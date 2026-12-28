import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { isWinter } from '../winter/season.js'
import { bump } from './bumps.js'
import { uniforms as light } from './daylight.js'
import { SCATTER } from './sky.js'
import { HOME, heightAt, MIDDLE, pathDistance, PLOTS, shore, SIZE } from './terrain.js'

// A picture of distances instead of colours. Distances change evenly, so the graphics card can read them
// between two pixels and draw every edge sharp, however close the camera is.
function distances(px, size, read) {
  const data = new Uint16Array(px * px * 2)
  for (let j = 0; j < px; j++)
    for (let i = 0; i < px; i++) {
      const [r, g] = read(((i + 0.5) / px - 0.5) * size, ((j + 0.5) / px - 0.5) * size + MIDDLE)
      data[(j * px + i) * 2] = THREE.DataUtils.toHalfFloat(r)
      data[(j * px + i) * 2 + 1] = THREE.DataUtils.toHalfFloat(g)
    }
  const texture = new THREE.DataTexture(data, px, px, THREE.RGFormat, THREE.HalfFloatType)
  texture.magFilter = texture.minFilter = THREE.LinearFilter
  texture.needsUpdate = true
  return texture
}

// Sand, grass and paths, painted from the distance to the coast (r) and to the nearest path (g).
const PAINT = /* glsl */ `
  uniform sampler2D uLand;
  uniform vec3 uGrass, uLight, uDark;
  uniform sampler2D uSand, uTurf;
  varying vec2 vLand;
  float grain(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float soft(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(grain(i), grain(i + vec2(1, 0)), f.x), mix(grain(i + vec2(0, 1)), grain(i + vec2(1, 1)), f.x), f.y);
  }
  // An edge between a and b that never gets thinner than a pixel, so it does not flicker from far away.
  float edge(float a, float b, float x) {
    float m = (a + b) * 0.5, h = max((b - a) * 0.5, fwidth(x) * 0.75);
    return smoothstep(m - h, m + h, x);
  }
  float gShore, gPath;
  vec3 paintLand() {
    vec2 at = vLand;
    vec2 far = texture2D(uLand, (at - vec2(0.0, ${MIDDLE.toFixed(1)})) / ${SIZE.toFixed(1)} + 0.5).rg;
    float d = far.r, p = far.g + (soft(at * 5.0) - 0.5) * 0.035;
    gShore = d;
    gPath = p;
    vec3 c = mix(vec3(0.890, 0.773, 0.549), vec3(0.973, 0.886, 0.682), smoothstep(0.1, 0.6, d));
    c *= mix(vec3(0.80, 0.76, 0.72), vec3(1.0), smoothstep(0.02, 0.42, d)); // wet sand
    c = mix(c, vec3(0.851, 0.655, 0.396), edge(1.4, 1.6, d));
    // soft patches of lighter and darker grass
    float patch_ = sin(at.x * 1.1 + sin(at.y * 0.9) * 1.4) * sin(at.y * 1.2 + sin(at.x * 0.7));
    vec3 g = mix(uGrass, patch_ > 0.0 ? uLight : uDark, smoothstep(0.15, 0.6, abs(patch_)) * 0.55);
    vec3 road = mix(vec3(0.941, 0.820, 0.600), vec3(0.812, 0.690, 0.435), edge(0.29, 0.35, p));
    g = mix(road, g, edge(0.39, 0.44, p));
    c = mix(c, g, edge(1.75, 1.83, d + 0.05 * sin(at.x * 9.0) * sin(at.y * 8.0)));
    // a little unevenness that only shows from close by
    float near = 1.0 - smoothstep(0.02, 0.08, fwidth(at.x) + fwidth(at.y));
    c *= 1.0 + near * ((soft(at * 9.0) - 0.5) * 0.045 + (soft(at * 31.0) - 0.5) * 0.035);
    return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c));
  }`

// Ripples in the sand and tufts in the grass or snow, only for the light.
const BUMPY = /* glsl */ `
  float sandy = 1.0 - smoothstep(1.55, 1.9, gShore), way = 1.0 - smoothstep(0.36, 0.46, gPath);
  vec2 dune = texture2D(uSand, vLand * 0.42).xy - 0.5, turf = texture2D(uTurf, vLand * 0.31).xy - 0.5;
  vec2 rough = mix(turf * 0.8, dune * 0.75, max(sandy * smoothstep(0.15, 0.6, gShore), way * 0.35));
  normal = normalize(normal + (viewMatrix * vec4(rough.x, 0.0, rough.y, 0.0)).xyz);`

// Low mounds in the grass and the sand. Paths and places with something on them stay flat, so nothing floats.
function mound(x, z) {
  const d = shore(x, z)
  if (d < 0.35) return 0
  const free = Math.min(1, (d - 0.35) / 0.5) * Math.min(1, Math.max(0, pathDistance(x, z) - 0.5) * 2) * Math.min(1, Math.max(0, Math.min(...[HOME, ...PLOTS].map((p) => Math.hypot(p.x - x, p.z - z))) - 1.5))
  return free * 0.045 * (Math.sin(x * 1.7 + Math.sin(z * 1.3)) * Math.sin(z * 1.9 + Math.sin(x * 1.1)) - 0.35)
}

function landMaterial() {
  const rgb = (hex) => new THREE.Vector3((hex >> 16) & 255, (hex >> 8) & 255, hex & 255).divideScalar(255)
  const [grass, light, dark] = (isWinter() ? [0xe6f1f7, 0xf7fbfe, 0xcfe3ef] : [0x8ed35c, 0xa9e06c, 0x74bf50]).map(rgb)
  // The paths only matter on the grass.
  const land = distances(768, SIZE, (x, z) => {
    const d = shore(x, z)
    return [d, d > 1.2 ? Math.min(1, pathDistance(x, z)) : 1]
  })
  const material = new THREE.MeshStandardMaterial({ roughness: 0.95 })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uLand: { value: land }, uGrass: { value: grass }, uLight: { value: light }, uDark: { value: dark }, uSand: { value: bump('sand') }, uTurf: { value: bump('grass') } })
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vLand;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLand = position.xz;')
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${PAINT}`).replace('#include <map_fragment>', 'diffuseColor.rgb = paintLand();')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.3, roughnessFactor, smoothstep(0.04, 0.42, gShore));')
      .replace('#include <normal_fragment_maps>', BUMPY)
  }
  return material
}

// Both pictures are made once and kept: React draws the scene again when the models arrive.
let ground
function makeGround() {
  if (ground) return ground

  const n = 220
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, n, n).rotateX(-Math.PI / 2).translate(0, 0, MIDDLE)
  const at = geo.attributes.position
  for (let i = 0; i < at.count; i++) at.setY(i, heightAt(at.getX(i), at.getZ(i)) + mound(at.getX(i), at.getZ(i)))
  geo.computeVertexNormals()
  ground = { geometry: geo, material: landMaterial() }
  return ground
}

// A tap on the ground or the sea tells where it was; a drag of the island does not count.
const tapped = (onTap) =>
  onTap &&
  ((e) => {
    if (e.delta > 8) return
    e.stopPropagation()
    onTap(e.point.x, e.point.z)
  })

export function Ground({ onTap }) {
  const { geometry, material } = makeGround()
  return <mesh geometry={geometry} material={material} receiveShadow name="ground" onClick={tapped(onTap)} />
}

const WATER = 68 // the square around the island where the sea knows how far the coast is

// Three long waves that lift the surface; near the beach they grow small and leave the foam lines alone.
const WAVES = /* glsl */ `
  uniform float uTime;
  uniform sampler2D uShore;
  float outAt(vec2 at) {
    vec2 uv = (at - vec2(0.0, ${MIDDLE.toFixed(1)})) / ${WATER.toFixed(1)} + 0.5;
    float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
    return mix(6.0, clamp(texture2D(uShore, uv).r, -1.0, 6.0), inside);
  }
  vec3 wave(vec2 at, vec2 dir, float k, float speed, float high) {
    float a = dot(at, dir) * k + uTime * speed;
    return vec3(high * sin(a), high * k * cos(a) * dir);
  }
  // height, and how steep it is along x and z
  vec3 waves(vec2 at) {
    return wave(at, vec2(0.83, 0.56), 0.95, 1.05, 0.075) + wave(at, vec2(-0.45, 0.89), 1.35, 1.35, 0.05) + wave(at, vec2(0.28, -0.96), 2.1, 1.7, 0.026);
  }`

const VERTEX = /* glsl */ `
  varying vec3 vAt;
  ${WAVES}
  void main() {
    vec4 p = modelMatrix * vec4(position, 1.0);
    p.y += waves(p.xz).x * smoothstep(0.4, 4.0, outAt(p.xz));
    vAt = p.xyz;
    gl_Position = projectionMatrix * viewMatrix * p;
  }`

// Turquoise near the beach, deep blue outside, foam lines that run up the sand. The surface reflects the
// sky the more the flatter one looks at it, and the sun sparkles on the small ripples.
const FRAGMENT = /* glsl */ `
  varying vec3 vAt;
  uniform sampler2D uRipples;
  ${WAVES}
  ${SCATTER}
  uniform vec3 uSea, uLit;
  uniform float uStars;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  void main() {
    vec2 at = vAt.xz;
    // distance from the coast line, -1..6; the edge of the water runs up and down the sand
    float coast = outAt(at);
    float out_ = coast + 0.12 + 0.1 * sin(uTime * 0.9 + noise(at * 0.6) * 5.0);
    float n = noise(at * 1.3 + uTime * 0.25);
    vec3 c = mix(vec3(0.50, 0.93, 0.88), vec3(0.16, 0.76, 0.83), smoothstep(0.0, 1.6, out_));
    c = mix(c, vec3(0.07, 0.52, 0.76), smoothstep(1.2, 5.5, out_ + n * 0.5));
    // soft light net on the shallow bottom
    float net = abs(noise(at * 2.2 + uTime * 0.3) - noise(at * 2.2 - uTime * 0.25 + 9.0));
    c += (1.0 - smoothstep(0.0, 0.07, net)) * 0.13 * (1.0 - smoothstep(0.5, 4.0, out_) * 0.85);
    // foam
    float line_ = fract(out_ * 0.62 + uTime * 0.13 + n * 0.12);
    float line = smoothstep(0.86, 0.93, line_) * (1.0 - smoothstep(0.96, 1.0, line_));
    float foam = line * (1.0 - smoothstep(0.6, 2.6, out_)) * step(0.32, noise(at * 3.0 + 4.0));
    foam = max(foam, 1.0 - smoothstep(0.05, 0.2 + 0.12 * n, out_));
    // the colours above are written as they look on a screen; light is added up in the linear space
    c = pow(c, vec3(2.2));

    vec3 swell = waves(at) * smoothstep(0.4, 4.0, coast);
    vec2 r = texture2D(uRipples, at * 0.16 + uTime * vec2(0.013, 0.009)).xy + texture2D(uRipples, at * 0.29 - uTime * vec2(0.011, 0.017)).xy - 1.0;
    vec3 see = normalize(cameraPosition - vAt);
    float far = length(cameraPosition - vAt);
    vec3 normal = normalize(vec3(-swell.y + r.x * 0.34, 1.0, -swell.z + r.y * 0.34));
    c *= uSea * (1.0 + 0.5 * (dot(normal, uSun) - uSun.y));
    vec3 back = reflect(-see, normal);
    float shine = 0.02 + 0.98 * pow(1.0 - max(dot(normal, see), 0.0), 5.0);
    c = mix(c, skyColor(vec3(back.x, abs(back.y), back.z)), min(shine, 0.75) * smoothstep(0.1, 1.5, out_));
    vec3 half_ = normalize(see + uSun);
    float spark = pow(max(dot(normalize(vec3(normal.x * 1.7, normal.y, normal.z * 1.7)), half_), 0.0), 420.0);
    c += mix(vec3(1.0, 0.92, 0.75), vec3(0.4, 0.5, 0.7), uStars) * spark * 5.0 * smoothstep(0.8, 2.5, out_);
    c = mix(c, uLit, foam * 0.9);
    c = mix(c, skyColor(vec3(-see.x, 0.0, -see.z)), smoothstep(34.0, 66.0, length(at)));
    gl_FragColor = vec4(c, smoothstep(0.0, 0.05, out_) * mix(0.8, 1.0, smoothstep(0.1, 2.2, out_)));
  }`

let coast
const coastDistance = () => (coast ??= distances(512, WATER, (x, z) => [-shore(x, z), 0]))

export function Sea({ onTap }) {
  // Made by hand: given as <shaderMaterial uniforms>, React would copy the values and the time would stand still.
  const material = useMemo(() => new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, uniforms: { ...light, uTime: { value: 0 }, uShore: { value: coastDistance() }, uRipples: { value: bump('water') } } }), [])
  useEffect(() => () => material.dispose(), [material])
  useFrame((_, dt) => {
    material.uniforms.uTime.value += Math.min(dt, 0.1)
  })
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={-0.02} material={material} onClick={tapped(onTap)} frustumCulled={false}>
      <ringGeometry args={[4, 70, 150, 74]} />
    </mesh>
  )
}
