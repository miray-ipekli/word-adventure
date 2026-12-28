import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { now } from './daylight.js'
import { heightAt, random } from './terrain.js'

// The New Year look of the island (see src/winter/season.js for its last day): falling snow, a snowman
// and a decorated tree by the well. The snow on the ground is painted in Land.jsx.
const FLAKES = 700
const HIGH = 14
const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

function Snow() {
  const ref = useRef()
  // a soft round flake; without a picture every point is a square
  const round = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 32
    const g = c.getContext('2d')
    const fade = g.createRadialGradient(16, 16, 4, 16, 16, 16)
    fade.addColorStop(0, '#fff')
    fade.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = fade
    g.fillRect(0, 0, 32, 32)
    return new THREE.CanvasTexture(c)
  }, [])
  const { geometry, speeds } = useMemo(() => {
    const rnd = random(5)
    const at = new Float32Array(FLAKES * 3)
    const list = []
    for (let i = 0; i < FLAKES; i++) {
      at.set([(rnd() - 0.5) * 44, rnd() * HIGH, (rnd() - 0.5) * 40 - 3], i * 3)
      list.push(0.5 + rnd() * 0.6)
    }
    return { geometry: new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(at, 3)), speeds: list }
  }, [])
  useFrame(({ clock }, dt) => {
    ref.current.material.color.setRGB(...now.lit)
    if (still()) return
    const at = geometry.attributes.position
    for (let i = 0; i < FLAKES; i++) {
      const y = at.getY(i) - speeds[i] * Math.min(dt, 0.1)
      at.setY(i, y < 0 ? HIGH : y)
      at.setX(i, at.getX(i) + Math.sin(clock.elapsedTime * 0.8 + i) * 0.003)
    }
    at.needsUpdate = true
  })
  return (
    <points ref={ref} geometry={geometry} frustumCulled={false}>
      <pointsMaterial map={round} color="#ffffff" size={0.15} transparent depthWrite={false} />
    </points>
  )
}

const Ball = ({ color, r, ...props }) => (
  <mesh castShadow {...props}>
    <sphereGeometry args={[r, 16, 12]} />
    <meshStandardMaterial color={color} roughness={0.85} />
  </mesh>
)

const LIGHTS = ['#ff5d5d', '#ffc83c', '#4fb8e8', '#ff8fb1', '#ffffff']

export default function Winter() {
  const bulbs = useMemo(() => {
    const list = []
    for (let i = 0; i < 17; i++) {
      const k = i / 17
      const r = 0.5 * (1 - k) + 0.06
      list.push({ at: [Math.cos(i * 2.4) * r, 0.3 + k * 1.05, Math.sin(i * 2.4) * r], color: LIGHTS[i % LIGHTS.length] })
    }
    return list
  }, [])
  return (
    <>
      <Snow />
      <group position={[-1.75, heightAt(-1.75, 3), 3]} rotation-y={0.4}>
        <Ball color="#ffffff" r={0.3} position-y={0.24} />
        <Ball color="#ffffff" r={0.21} position-y={0.64} />
        <Ball color="#ffffff" r={0.15} position-y={0.93} />
        <mesh position={[0, 0.93, 0.19]} rotation-x={Math.PI / 2} castShadow>
          <coneGeometry args={[0.032, 0.16, 8]} />
          <meshStandardMaterial color="#ff8a2a" />
        </mesh>
        {[-0.055, 0.055].map((x) => (
          <Ball key={x} color="#22304d" r={0.02} position={[x, 0.98, 0.135]} />
        ))}
        <mesh position-y={0.8} rotation-x={Math.PI / 2}>
          <torusGeometry args={[0.145, 0.04, 8, 18]} />
          <meshStandardMaterial color="#e8604c" />
        </mesh>
        <mesh position-y={1.13} castShadow>
          <cylinderGeometry args={[0.1, 0.11, 0.17, 14]} />
          <meshStandardMaterial color="#22304d" />
        </mesh>
        <mesh position-y={1.05}>
          <cylinderGeometry args={[0.18, 0.18, 0.025, 16]} />
          <meshStandardMaterial color="#22304d" />
        </mesh>
      </group>
      <group position={[2.35, heightAt(2.35, 3.5), 3.5]}>
        {[0.56, 0.43, 0.29].map((r, i) => (
          <mesh key={r} position-y={0.45 + i * 0.37} castShadow>
            <coneGeometry args={[r, 0.62, 9]} />
            <meshStandardMaterial color="#2f9a63" roughness={0.9} flatShading />
          </mesh>
        ))}
        {bulbs.map((b, i) => (
          <mesh key={i} position={b.at}>
            <sphereGeometry args={[0.045, 8, 6]} />
            <meshBasicMaterial color={b.color} />
          </mesh>
        ))}
        <mesh position-y={1.55}>
          <octahedronGeometry args={[0.12]} />
          <meshBasicMaterial color="#ffd23f" />
        </mesh>
      </group>
    </>
  )
}
