// The signs above the houses, games and animals. On a phone there is no room for all their names: there they are
// round icons, and show their name when the camera is near or their card is open. Everywhere they make room for each other.
import { useLayoutEffect, useRef } from 'react'
import { Html } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { arrange, ROUND } from './signs.js'

const NEAR = 30
const spots = new Set()
const phone = ({ width, height }) => Math.min(width, height) < 560

export function Tag({ at, z = 20, open, children }) {
  const small = useThree((s) => phone(s.size))
  return (
    <Html position={at} center zIndexRange={[open ? z + 1 : z, 0]}>
      <Spot at={at} open={open} small={small}>
        {children}
      </Spot>
    </Html>
  )
}

function Spot({ at: [x, y, z], open, small, children }) {
  const el = useRef(null)
  const spot = useRef(null)
  spot.current ??= { at: new THREE.Vector3(), now: null, wide: !small }
  // The size with the name, measured whenever something on the sign can have changed.
  useLayoutEffect(() => {
    const s = spot.current
    s.at.set(x, y, z)
    s.open = !!open
    delete el.current.dataset.small
    s.width = el.current.offsetWidth
    if (small && !s.wide) el.current.dataset.small = ''
  })
  useLayoutEffect(() => {
    const s = spot.current
    s.el = el.current
    spots.add(s)
    return () => spots.delete(s)
  }, [])
  return (
    <div ref={el} className="sign-spot">
      {children}
    </div>
  )
}

const seen = new THREE.Vector3()

// Goes behind the signs in the scene, so that they already stand where the camera sees them.
export function TidySigns() {
  useFrame(({ camera, size }, dt) => {
    const small = phone(size)
    const list = []
    for (const s of spots) {
      seen.copy(s.at).project(camera)
      const x = ((seen.x + 1) / 2) * size.width
      const y = ((1 - seen.y) / 2) * size.height
      if (seen.z > 1 || x < -60 || y < -60 || x > size.width + 60 || y > size.height + 60) continue
      const far = camera.position.distanceTo(s.at)
      list.push({ s, x, y, width: s.width, wide: s.wide, wish: s.open || !small ? 2 : far < NEAR * (s.wide ? 1.08 : 1) ? 1 : 0, far })
    }
    for (const { s, dx, dy, wide } of arrange(list, size.width, small ? ROUND : 32)) {
      if (s.wide !== wide) {
        s.wide = wide
        if (wide) delete s.el.dataset.small
        else s.el.dataset.small = ''
      }
      // glide to the new place
      const k = s.now ? 1 - Math.exp(-Math.min(dt, 0.1) * 12) : 1
      const now = s.now ?? { x: dx, y: dy }
      const next = { x: now.x + (dx - now.x) * k, y: now.y + (dy - now.y) * k }
      if (!s.now || Math.abs(next.x - now.x) + Math.abs(next.y - now.y) > 0.05) {
        s.now = next
        s.el.style.translate = `${next.x.toFixed(1)}px ${next.y.toFixed(1)}px`
      }
    }
  })
  return null
}
