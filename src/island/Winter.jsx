import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { now } from './daylight.js'
import { random } from './terrain.js'

// The New Year look of the island (see src/winter/season.js for its last day): falling snow. The snow on the
// ground is painted in Land.jsx, and the winter shelf of the shop is in lib/decor.js.
const FLAKES = 700
const HIGH = 14
const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export default function Winter() {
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
