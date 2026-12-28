import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { isWinter } from '../winter/season.js'
import { heightAt, MIDDLE, pathDistance, shore, SIZE } from './terrain.js'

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
  vec3 paintLand() {
    vec2 at = vLand;
    vec2 far = texture2D(uLand, (at - vec2(0.0, ${MIDDLE.toFixed(1)})) / ${SIZE.toFixed(1)} + 0.5).rg;
    float d = far.r, p = far.g + (soft(at * 5.0) - 0.5) * 0.035;
    vec3 c = mix(vec3(0.890, 0.773, 0.549), vec3(0.973, 0.886, 0.682), smoothstep(0.1, 0.6, d));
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

function landMaterial() {
  const rgb = (hex) => new THREE.Vector3((hex >> 16) & 255, (hex >> 8) & 255, hex & 255).divideScalar(255)
  const [grass, light, dark] = (isWinter() ? [0xe6f1f7, 0xf7fbfe, 0xcfe3ef] : [0x8ed35c, 0xa9e06c, 0x74bf50]).map(rgb)
  // The paths only matter on the grass.
  const land = distances(768, SIZE, (x, z) => {
    const d = shore(x, z)
    return [d, d > 1.2 ? Math.min(1, pathDistance(x, z)) : 1]
  })
  const material = new THREE.MeshStandardMaterial({ roughness: 1 })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uLand: { value: land }, uGrass: { value: grass }, uLight: { value: light }, uDark: { value: dark } })
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vLand;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLand = position.xz;')
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${PAINT}`).replace('#include <map_fragment>', 'diffuseColor.rgb = paintLand();')
  }
  return material
}

// Both pictures are made once and kept: React draws the scene again when the models arrive.
let ground
function makeGround() {
  if (ground) return ground

  const n = 170
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, n, n).rotateX(-Math.PI / 2).translate(0, 0, MIDDLE)
  const at = geo.attributes.position
  for (let i = 0; i < at.count; i++) at.setY(i, heightAt(at.getX(i), at.getZ(i)))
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

const VERTEX = /* glsl */ `
  varying vec2 vAt;
  varying float vFar;
  uniform float uTime;
  void main() {
    vec4 p = modelMatrix * vec4(position, 1.0);
    vAt = p.xz;
    p.y += 0.035 * sin(p.x * 0.9 + uTime) * cos(p.z * 0.8 + uTime * 0.8);
    vec4 v = viewMatrix * p;
    vFar = length(p.xz);
    gl_Position = projectionMatrix * v;
  }`

// Turquoise near the beach, deep blue outside, foam lines that run up the sand, and glints.
const FRAGMENT = /* glsl */ `
  varying vec2 vAt;
  varying float vFar;
  uniform float uTime;
  uniform sampler2D uShore;
  uniform vec3 uSky;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  void main() {
    vec2 uv = (vAt - vec2(0.0, ${MIDDLE.toFixed(1)})) / ${WATER.toFixed(1)} + 0.5;
    float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
    // distance from the coast line, -1..6; the edge of the water runs up and down the sand
    float out_ = mix(6.0, clamp(texture2D(uShore, uv).r, -1.0, 6.0), inside) + 0.12 + 0.1 * sin(uTime * 0.9 + noise(vAt * 0.6) * 5.0);
    float n = noise(vAt * 1.3 + uTime * 0.25);
    vec3 c = mix(vec3(0.50, 0.93, 0.88), vec3(0.16, 0.76, 0.83), smoothstep(0.0, 1.6, out_));
    c = mix(c, vec3(0.07, 0.52, 0.76), smoothstep(1.2, 5.5, out_ + n * 0.5));
    // soft light net on the shallow bottom
    float net = abs(noise(vAt * 2.2 + uTime * 0.3) - noise(vAt * 2.2 - uTime * 0.25 + 9.0));
    c += (1.0 - smoothstep(0.0, 0.07, net)) * 0.16 * (1.0 - smoothstep(0.5, 5.0, out_) * 0.7);
    // foam
    float wave = fract(out_ * 0.62 + uTime * 0.13 + n * 0.12);
    float line = smoothstep(0.86, 0.93, wave) * (1.0 - smoothstep(0.96, 1.0, wave));
    float foam = line * (1.0 - smoothstep(0.6, 2.6, out_)) * step(0.32, noise(vAt * 3.0 + 4.0));
    foam = max(foam, 1.0 - smoothstep(0.05, 0.2 + 0.12 * n, out_));
    c = mix(c, vec3(1.0), foam * 0.9);
    float glint = step(0.985, noise(vAt * vec2(5.0, 9.0) + vec2(uTime * 0.5, 0.0))) * smoothstep(1.5, 3.0, out_);
    c += glint * 0.5;
    c = mix(c, uSky, smoothstep(32.0, 66.0, vFar));
    gl_FragColor = vec4(c, smoothstep(0.0, 0.05, out_) * mix(0.8, 1.0, smoothstep(0.1, 2.2, out_)));
  }`

let coast
const coastDistance = () => (coast ??= distances(512, WATER, (x, z) => [-shore(x, z), 0]))

export function Sea({ sky, onTap }) {
  const ref = useRef()
  const uniforms = useMemo(() => {
    // The colours above are written as they should look on the screen, so the sky is not converted either.
    const s = new THREE.Color().setStyle(sky, THREE.LinearSRGBColorSpace)
    return { uTime: { value: 0 }, uShore: { value: coastDistance() }, uSky: { value: s } }
  }, [sky])
  useFrame((_, dt) => {
    ref.current.uniforms.uTime.value += Math.min(dt, 0.1)
  })
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={-0.02} onClick={tapped(onTap)}>
      <circleGeometry args={[70, 72]} />
      <shaderMaterial ref={ref} vertexShader={VERTEX} fragmentShader={FRAGMENT} uniforms={uniforms} transparent />
    </mesh>
  )
}
