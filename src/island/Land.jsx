import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { isWinter } from '../winter/season.js'
import { heightAt, MIDDLE, pathDistance, shore, SIZE } from './terrain.js'

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

// Sand, grass and paths, painted once into a picture that lies over the ground.
function paintGround(px = 768) {
  const data = new Uint8Array(px * px * 4)
  const color = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255]
  const wet = color(0xe3c58c), sand = color(0xf8e2ae), cliff = color(0xd9a765), [grass, light, dark] = (isWinter() ? [0xe6f1f7, 0xf7fbfe, 0xcfe3ef] : [0x8ed35c, 0xa9e06c, 0x74bf50]).map(color), dirt = color(0xf0d199), rim = color(0xcfb06f)
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)
  for (let j = 0; j < px; j++)
    for (let i = 0; i < px; i++) {
      const x = ((i + 0.5) / px - 0.5) * SIZE
      const z = ((j + 0.5) / px - 0.5) * SIZE + MIDDLE
      const d = shore(x, z)
      let c = mix(wet, sand, smooth(0.1, 0.6, d))
      if (d > 1.3) {
        c = mix(c, cliff, smooth(1.4, 1.6, d))
        // soft patches of lighter and darker grass
        const patch = Math.sin(x * 1.1 + Math.sin(z * 0.9) * 1.4) * Math.sin(z * 1.2 + Math.sin(x * 0.7))
        let g = mix(grass, patch > 0 ? light : dark, smooth(0.15, 0.6, Math.abs(patch)) * 0.55)
        const p = pathDistance(x, z)
        if (p < 0.6) g = mix(mix(dirt, rim, smooth(0.28, 0.36, p)), g, smooth(0.38, 0.46, p))
        c = mix(c, g, smooth(1.72, 1.86, d + 0.05 * Math.sin(x * 9) * Math.sin(z * 8)))
      }
      data.set([c[0], c[1], c[2], 255], (j * px + i) * 4)
    }
  const texture = new THREE.DataTexture(data, px, px)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.magFilter = THREE.LinearFilter
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.anisotropy = 4
  texture.needsUpdate = true
  return texture
}

// Both pictures are made once and kept: React draws the scene again when the models arrive.
let ground
function makeGround() {
  if (ground) return ground

  const n = 170
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, n, n).rotateX(-Math.PI / 2).translate(0, 0, MIDDLE)
  const at = geo.attributes.position
  const uv = geo.attributes.uv
  for (let i = 0; i < at.count; i++) {
    at.setY(i, heightAt(at.getX(i), at.getZ(i)))
    uv.setXY(i, at.getX(i) / SIZE + 0.5, (at.getZ(i) - MIDDLE) / SIZE + 0.5)
  }
  geo.computeVertexNormals()
  ground = { geometry: geo, map: paintGround() }
  return ground
}

export function Ground() {
  const { geometry, map } = makeGround()
  return (
    <mesh geometry={geometry} receiveShadow name="ground">
      <meshStandardMaterial map={map} roughness={1} />
    </mesh>
  )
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
    float out_ = mix(6.0, texture2D(uShore, uv).r * 7.0 - 1.0, inside) + 0.12 + 0.1 * sin(uTime * 0.9 + noise(vAt * 0.6) * 5.0);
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
function paintCoast() {
  if (coast) return coast
  const px = 512
  const data = new Uint8Array(px * px * 4)
  for (let j = 0; j < px; j++)
    for (let i = 0; i < px; i++) {
      const d = -shore(((i + 0.5) / px - 0.5) * WATER, ((j + 0.5) / px - 0.5) * WATER + MIDDLE)
      data[(j * px + i) * 4] = Math.max(0, Math.min(1, (d + 1) / 7)) * 255
    }
  const texture = new THREE.DataTexture(data, px, px)
  texture.magFilter = texture.minFilter = THREE.LinearFilter
  texture.needsUpdate = true
  coast = texture
  return coast
}

export function Sea({ sky }) {
  const ref = useRef()
  const uniforms = useMemo(() => {
    // The colours above are written as they should look on the screen, so the sky is not converted either.
    const s = new THREE.Color().setStyle(sky, THREE.LinearSRGBColorSpace)
    return { uTime: { value: 0 }, uShore: { value: paintCoast() }, uSky: { value: s } }
  }, [sky])
  useFrame((_, dt) => {
    ref.current.uniforms.uTime.value += Math.min(dt, 0.1)
  })
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={-0.02}>
      <circleGeometry args={[70, 72]} />
      <shaderMaterial ref={ref} vertexShader={VERTEX} fragmentShader={FRAGMENT} uniforms={uniforms} transparent />
    </mesh>
  )
}
