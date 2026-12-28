// Sets the light to the hour of the player's clock, and what only the dark brings: pools of light under the
// lamps and in front of the doors, and fireflies.
import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { isWinter } from '../winter/season.js'
import { hourOf, NOON, now, setHour, uniforms } from './daylight.js'
import { Motes } from './Particles.jsx'
import { heightAt } from './terrain.js'

// `always` keeps the day; under water it is always day too, because the dive has its own light.
export function Daylight({ always, under }) {
  const scene = useThree((s) => s.scene)
  useEffect(() => {
    const set = () => setHour(always || under ? NOON : hourOf())
    set()
    const timer = setInterval(set, 20_000)
    return () => {
      clearInterval(timer)
      setHour(NOON)
    }
  }, [always, under])
  useFrame(() => {
    scene.environmentIntensity = (under ? 0.75 : isWinter() ? 0.5 : 0.62) * now.photo
  })
  return null
}

const POOL = {
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
  fragmentShader: `varying vec2 vUv; uniform float uLamp;
    void main() {
      float r = length(vUv - 0.5) * 2.0;
      float a = pow(max(0.0, 1.0 - r), 1.8);
      gl_FragColor = vec4(vec3(1.0, 0.56, 0.2) * a * uLamp * 0.62, 1.0);
    }`,
}
const spot = new THREE.Object3D()
// `items`: [{ x, z, r }], r is how far the light reaches.
export function Pools({ items }) {
  const ref = useRef()
  const material = useMemo(() => {
    const m = new THREE.ShaderMaterial({ ...POOL, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })
    Object.assign(m.uniforms, { uLamp: uniforms.uLamp })
    return m
  }, [])
  useEffect(() => () => material.dispose(), [material])
  const key = items.map((p) => `${p.x},${p.z},${p.r}`).join()
  useEffect(() => {
    items.forEach((p, i) => {
      spot.position.set(p.x, Math.max(0, heightAt(p.x, p.z)) + 0.05, p.z)
      spot.rotation.set(-Math.PI / 2, 0, 0)
      spot.scale.setScalar(p.r)
      spot.updateMatrix()
      ref.current.setMatrixAt(i, spot.matrix)
    })
    ref.current.instanceMatrix.needsUpdate = true
  }, [key])
  useFrame(() => {
    ref.current.visible = now.lamp > 0.02
  })
  return (
    <instancedMesh key={items.length} ref={ref} args={[null, material, items.length]} frustumCulled={false} raycast={() => null}>
      <planeGeometry args={[2, 2]} />
    </instancedMesh>
  )
}

// Only on warm nights.
export function Fireflies({ around }) {
  const ref = useRef()
  const at = useMemo(() => around.filter((_, i) => i % 5 === 0).slice(0, 14).map((f) => [f.x, heightAt(f.x, f.z) + 0.25, f.z]), [around])
  useFrame(() => {
    ref.current.visible = now.stars > 0.2
  })
  return (
    <group ref={ref}>
      <Motes kind="fireflies" at={at} />
    </group>
  )
}
