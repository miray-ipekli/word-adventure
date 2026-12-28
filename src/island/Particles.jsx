// Small things in the air: sparks, smoke, spray at the beach, dust, confetti. Every point works out its own
// place from the time, on the graphics card, so hundreds of them cost next to nothing.
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { uniforms as light } from './daylight.js'
import { random } from './terrain.js'

const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

// Colours over 1 are brighter than white, which makes them glow.
const KINDS = {
  sparks: { n: 16, life: 1.5, up: 0.75, wide: 0.16, fall: 0, size: [0.045, 0.015], from: [5, 2.2, 0.5], to: [2.5, 0.4, 0.05], alpha: 1, add: true },
  smoke: { n: 14, life: 4.5, up: 0.32, wide: 0.12, fall: 0, wind: 0.1, size: [0.16, 0.5], from: [0.8, 0.8, 0.84], to: [0.92, 0.94, 0.97], alpha: 0.34 },
  spray: { n: 7, life: 1.7, up: 1.15, wide: 0.42, fall: 1.45, size: [0.05, 0.03], from: [1.3, 1.35, 1.4], to: [1, 1.1, 1.15], alpha: 0.85, rest: 2.2 },
  dust: { n: 46, life: 1.3, up: 0.6, wide: 1.5, fall: 0.35, size: [0.3, 0.75], from: [0.82, 0.68, 0.46], to: [0.93, 0.86, 0.72], alpha: 0.5 },
  fireflies: { n: 3, life: 5, up: 0.12, wide: 0.9, fall: 0, wind: 0.02, size: [0.075, 0.075], from: [2.6, 2.4, 0.5], to: [2.2, 2.6, 0.6], alpha: 1, add: true },
  puff: { n: 16, life: 0.9, up: 0.5, wide: 0.7, fall: 0.2, size: [0.2, 0.5], from: [0.82, 0.68, 0.46], to: [0.93, 0.86, 0.72], alpha: 0.5 },
  leaves: { n: 34, life: 1.5, up: 1.9, wide: 0.9, fall: 1.5, size: [0.1, 0.07], alpha: 1, colors: [[0.2, 0.42, 0.06], [0.33, 0.5, 0.09], [0.5, 0.46, 0.12]], square: true },
  chips: { n: 30, life: 1.3, up: 2, wide: 0.9, fall: 1.9, size: [0.1, 0.07], alpha: 1, colors: [[0.45, 0.24, 0.09], [0.62, 0.37, 0.15], [0.3, 0.15, 0.06]], square: true },
  stones: { n: 26, life: 1.1, up: 1.9, wide: 0.9, fall: 2.2, size: [0.11, 0.08], alpha: 1, colors: [[0.3, 0.33, 0.4], [0.45, 0.48, 0.55], [0.2, 0.4, 0.06]], square: true },
  confetti: { n: 90, life: 2.6, up: 3.4, wide: 1.5, fall: 1.9, size: [0.095, 0.075], alpha: 1, colors: [[1, 0.22, 0.15], [1, 0.55, 0.05], [0.08, 0.5, 0.95], [0.25, 0.75, 0.2], [1, 0.3, 0.55]], square: true },
}

const VERTEX = /* glsl */ `
  attribute vec4 aSeed;
  attribute vec3 aTint;
  uniform float uTime, uLife, uUp, uWide, uFall, uWind, uRest, uPixels, uOnce;
  uniform vec2 uSize;
  varying float vAge, vSeed;
  varying vec3 vTint;
  void main() {
    float t = uOnce > 0.5 ? uTime / uLife : fract(uTime / (uLife * uRest) + aSeed.w) * uRest;
    vAge = t;
    vSeed = aSeed.x;
    vTint = aTint;
    float s = t * uLife, a = aSeed.x * 6.2832;
    vec3 p = position;
    p.xz += vec2(cos(a), sin(a)) * uWide * sqrt(aSeed.y) * (uOnce > 0.5 ? 1.0 - exp(-2.5 * t) : 0.25 + t);
    p.y += uUp * s * (0.55 + 0.9 * aSeed.z) - uFall * s * s;
    p.x += uWind * s * s;
    p.x += sin(s * 3.0 + a) * 0.05;
    vec4 eye = modelViewMatrix * vec4(p, 1.0);
    gl_Position = t < 0.0 || t >= 1.0 ? vec4(0.0, 0.0, 9.0, 1.0) : projectionMatrix * eye;
    gl_PointSize = mix(uSize.x, uSize.y, t) * (0.7 + 0.6 * aSeed.z) * uPixels / -eye.z;
  }`
const FRAGMENT = /* glsl */ `
  uniform vec3 uFrom, uTo, uDim;
  uniform float uAlpha, uSquare;
  varying float vAge, vSeed;
  varying vec3 vTint;
  void main() {
    vec2 q = gl_PointCoord - 0.5;
    float a = smoothstep(0.5, 0.1, length(q));
    if (uSquare > 0.5) {
      float w = vSeed * 20.0 + vAge * 16.0;
      q = mat2(cos(w), sin(w), -sin(w), cos(w)) * q;
      a = step(abs(q.x), 0.34) * step(abs(q.y), 0.34 * abs(cos(w * 1.3)) + 0.04);
    }
    a *= uAlpha * smoothstep(0.0, 0.12, vAge) * (1.0 - smoothstep(0.6, 1.0, vAge));
    if (a < 0.01) discard;
    gl_FragColor = vec4(uSquare > 0.5 ? vTint : mix(uFrom, uTo, vAge) * uDim, a);
  }`

const drawn = new THREE.Vector2()

// `at` is a list of [x, y, z]. With `once` the points fly a single time, from the moment they appear.
export function Motes({ kind, at, once = false }) {
  const k = KINDS[kind]
  const { geometry, material } = useMemo(() => {
    const rnd = random(at.length * 13 + k.n)
    const [place, seed, tint] = [[], [], []]
    for (const p of at)
      for (let i = 0; i < k.n; i++) {
        place.push(...p)
        seed.push(rnd(), rnd(), rnd(), rnd())
        tint.push(...(k.colors ? k.colors[i % k.colors.length] : [1, 1, 1]))
      }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(place, 3))
    g.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 4))
    g.setAttribute('aTint', new THREE.Float32BufferAttribute(tint, 3))
    const values = { uTime: 0, uLife: k.life, uUp: k.up, uWide: k.wide, uFall: k.fall, uWind: k.wind ?? 0, uRest: k.rest ?? 1, uPixels: 1, uOnce: once ? 1 : 0, uSize: new THREE.Vector2(...k.size), uFrom: new THREE.Vector3(...(k.from ?? [1, 1, 1])), uTo: new THREE.Vector3(...(k.to ?? [1, 1, 1])), uAlpha: k.alpha, uSquare: k.square ? 1 : 0 }
    const m = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, blending: k.add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: Object.fromEntries(Object.entries(values).map(([n, value]) => [n, { value }])) })
    m.uniforms.uDim = k.add ? { value: new THREE.Vector3(1, 1, 1) } : light.uLit // what does not glow gets dark with the island
    return { geometry: g, material: m }
  }, [kind, at, once])
  useEffect(
    () => () => {
      geometry.dispose()
      material.dispose()
    },
    [geometry, material],
  )
  const start = useRef(null)
  const calm = useMemo(still, [])
  useFrame(({ clock, gl, camera }) => {
    start.current ??= clock.elapsedTime
    const u = material.uniforms
    u.uTime.value = clock.elapsedTime - (once ? start.current : 0)
    u.uPixels.value = (gl.getDrawingBufferSize(drawn).y * camera.projectionMatrix.elements[5]) / 2
  })
  return calm ? null : <points geometry={geometry} material={material} frustumCulled={false} raycast={() => null} />
}

const HERE = [[0, 0.1, 0]]
const ABOVE = [[0, 1.5, 0]]
// Dust while a building grows, confetti when it is finished.
export const Burst = ({ kind }) => <Motes key={kind} kind={kind} at={kind === 'confetti' ? ABOVE : HERE} once />

// Butterflies over the flowers of the warm months.
const WINGS = ['#ff9f43', '#ffe066', '#7cc8ff', '#ff8fc0'].map((c) => new THREE.Color(c))
const body = new THREE.Object3D()
const wing = new THREE.Object3D()
const both = new THREE.Matrix4()
export function Butterflies({ around }) {
  const ref = useRef()
  const list = useMemo(() => around.filter((_, i) => i % Math.max(1, Math.floor(around.length / 9)) === 0).slice(0, 9), [around])
  const shape = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(0, -0.05)
    s.quadraticCurveTo(0.13, -0.13, 0.1, -0.01)
    s.quadraticCurveTo(0.2, 0.13, 0.02, 0.07)
    s.lineTo(0, -0.05)
    return new THREE.ShapeGeometry(s, 5).rotateX(-Math.PI / 2)
  }, [])
  useEffect(() => () => shape.dispose(), [shape])
  useFrame(({ clock }) => {
    if (!ref.current) return
    const t = clock.elapsedTime
    list.forEach((f, i) => {
      const s = t * (0.35 + (i % 3) * 0.08) + i * 9
      const x = f.x + Math.sin(s) * 0.9 + Math.sin(s * 2.7) * 0.25
      const z = f.z + Math.cos(s * 0.8) * 0.8
      body.position.set(x, 1.15 + Math.sin(s * 3.1) * 0.22, z)
      body.rotation.set(0.25, -s * 1.1, 0)
      body.updateMatrix()
      for (const side of [0, 1]) {
        wing.rotation.set(0, 0, (side ? -1 : 1) * (0.25 + Math.sin(t * 17 + i) * 0.85))
        wing.scale.set(side ? -1 : 1, 1, 1)
        wing.updateMatrix()
        ref.current.setMatrixAt(i * 2 + side, both.multiplyMatrices(body.matrix, wing.matrix))
        ref.current.setColorAt(i * 2 + side, WINGS[i % WINGS.length])
      }
    })
    ref.current.instanceMatrix.needsUpdate = true
    ref.current.instanceColor.needsUpdate = true
  })
  if (still() || !list.length) return null
  return (
    <instancedMesh ref={ref} args={[shape, null, list.length * 2]} frustumCulled={false} raycast={() => null}>
      <meshStandardMaterial side={THREE.DoubleSide} roughness={0.6} />
    </instancedMesh>
  )
}
