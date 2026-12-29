// The trading boat of the special week: its sail has the colour of the theme, and the present stands on the deck
// until it is earned.
import { useCallback, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { decorKind } from '../lib/decor.js'
import { Thing } from './Decor.jsx'
import { box, Parts, pole } from './Improved.jsx'
import { MERCHANT } from './terrain.js'

const outline = (grow) => {
  const s = new THREE.Shape()
  s.moveTo(-1.35 - grow, 0.62 + grow)
  s.quadraticCurveTo(-1.2 - grow, -0.18, -0.5, -0.2)
  s.lineTo(0.55, -0.2)
  s.quadraticCurveTo(1.35 + grow, -0.1, 1.6 + grow, 0.7 + grow)
  s.quadraticCurveTo(0.1, 0.2 + grow, -1.35 - grow, 0.62 + grow)
  return s
}
const hull = (grow, depth) => new THREE.ExtrudeGeometry(outline(grow), { depth, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.1, bevelSegments: 2, curveSegments: 10 }).translate(0, 0, -depth / 2)
// A sail full of wind, in stripes.
function sail(add, color) {
  for (let i = 0; i < 5; i++) {
    const g = new THREE.PlaneGeometry(1.25, 0.22, 10, 2).translate(0, 1.85 - i * 0.22, 0)
    const p = g.attributes.position
    for (let k = 0; k < p.count; k++) p.setZ(k, (1 - (p.getX(k) / 0.64) ** 2) * 0.24 * Math.sin(((1.96 - p.getY(k)) / 1.1) * Math.PI * 0.85 + 0.25))
    g.computeVertexNormals()
    add(g.rotateY(0.5).translate(-0.1, 0, 0.04), i % 2 ? 0xfffaf0 : color)
  }
}

export function Merchant({ state, onTap, visible }) {
  const ref = useRef()
  const { color } = state.theme
  const make = useCallback(
    ({ add, lamp }) => {
      add(hull(0, 0.62), 0x9a6236)
      add(new THREE.BoxGeometry(2.35, 0.05, 0.66).translate(0.05, 0.33, 0), 0xd79e63)
      for (const z of [-0.44, 0.44]) add(box(2.1, 0.07, 0.04, 0.05, 0.2, z), color)
      add(pole(0.045, 2, -0.1, 0.1, 0), 0x7d5a3c)
      add(new THREE.CylinderGeometry(0.025, 0.025, 1.4, 8).rotateZ(Math.PI / 2).rotateY(0.5).translate(-0.1, 1.98, 0.03), 0x7d5a3c)
      sail(add, color)
      add(new THREE.ConeGeometry(0.1, 0.42, 3).rotateZ(-Math.PI / 2).scale(1, 1, 0.15).translate(0.14, 2.2, 0), 0xffc83c)
      // goods at the back, and a lantern
      for (const [x, y, z, s, c] of [[-0.78, 0.48, 0.12, 0.26, 0xdca05c], [-0.55, 0.46, -0.16, 0.22, 0xc08248], [-0.76, 0.71, 0.08, 0.18, 0xffc83c]]) add(new THREE.BoxGeometry(s, s, s).rotateY(x * 3).translate(x, y, z), c)
      add(new THREE.CylinderGeometry(0.1, 0.1, 0.26, 12).translate(-0.98, 0.52, -0.12), 0x8a4f2c)
      add(pole(0.018, 0.5, -1.22, 0.45, 0), 0x33415c)
      lamp(new THREE.SphereGeometry(0.07, 10, 8).translate(-1.22, 1, 0))
    },
    [color],
  )
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    ref.current.position.y = 0.02 + Math.sin(t * 1.1) * 0.04
    ref.current.rotation.x = Math.sin(t * 0.8) * 0.025
    ref.current.rotation.z = Math.sin(t * 0.9 + 1) * 0.025
  })
  const { r } = decorKind(state.prize.id)
  return (
    <group
      position={[MERCHANT.x, 0, MERCHANT.z]}
      rotation-y={MERCHANT.turn}
      visible={visible}
      onClick={(e) => {
        if (e.delta > 8 || !onTap) return
        e.stopPropagation()
        onTap()
      }}
    >
      <group ref={ref}>
        <Parts make={make} />
        {!state.won && (
          <group position={[0.68, 0.36, 0]} scale={0.24 / r}>
            <Thing kind={state.prize.id} />
          </group>
        )}
      </group>
    </group>
  )
}
