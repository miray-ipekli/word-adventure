// What an improved place of a mini game gets on the island (levels 2 and 3 of places.js).
// Everything of one place is a single mesh, and its lamps are a second one that lights up in the evening.
import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { now } from './daylight.js'
import { heightAt, PIER, TABLE } from './terrain.js'
import { paint } from './Things.jsx'

const WOOD = 0x94623a
const LIGHT_WOOD = 0xd79e63
const RED = 0xe8604c
const CREAM = 0xfffaf0
const COLORS = [0xe8604c, 0xffc83c, 0x35bdd3, 0x57b94c, 0xff8fb3]

export const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z)
export const pole = (r, h, x, y, z) => new THREE.CylinderGeometry(r, r, h, 8).translate(x, y + h / 2, z)
const bulb = (r, x, y, z) => new THREE.SphereGeometry(r, 10, 8).translate(x, y, z)
const between = (a, b, k, sag) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - Math.sin(k * Math.PI) * sag, a[2] + (b[2] - a[2]) * k]

// A hanging rope from one point to another.
function rope(a, b, sag) {
  const points = Array.from({ length: 9 }, (_, i) => new THREE.Vector3(...between(a, b, i / 8, sag)))
  return paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 12, 0.011, 4), 0x6b5a45)
}

const GLASS = new THREE.MeshStandardMaterial({ color: '#ffe9a8', emissive: '#ffb347', roughness: 0.4 })

export function Parts({ make, ...props }) {
  const { solid, lamps } = useMemo(() => {
    const solid = []
    const lamps = []
    make({ add: (g, color) => solid.push(paint(g, color)), raw: (g) => solid.push(g), lamp: (g) => lamps.push(g) })
    return { solid: mergeGeometries(solid), lamps: lamps.length ? mergeGeometries(lamps) : null }
  }, [make])
  useEffect(() => () => [solid, lamps].forEach((g) => g?.dispose()), [solid, lamps])
  useFrame(() => {
    GLASS.emissiveIntensity = 0.25 + now.lamp * 2.4
  })
  return (
    <group {...props}>
      <mesh geometry={solid} castShadow receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.8} side={THREE.DoubleSide} />
      </mesh>
      {lamps && <mesh geometry={lamps} material={GLASS} />}
    </group>
  )
}

// ---- The pier: lanterns on its posts, then a hut for divers on stilts ----
const LANTERNS = [[-0.42, 0.5], [0.42, 0.5], [-0.42, 1.9], [0.42, 1.9]]
function lanterns({ add, lamp }) {
  for (const [x, z] of LANTERNS) {
    add(pole(0.035, 0.62, x, 0.58, z), WOOD)
    add(box(0.15, 0.03, 0.15, x, 1.2, z), 0x33415c)
    lamp(box(0.1, 0.15, 0.1, x, 1.29, z))
    add(new THREE.ConeGeometry(0.12, 0.1, 4).rotateY(Math.PI / 4).translate(x, 1.42, z), 0x33415c)
  }
}
function hut(tools) {
  const { add, lamp } = tools
  lanterns(tools)
  const [x, z] = [-1.08, 0.95]
  for (const a of [-0.4, 0.4]) for (const b of [-0.4, 0.4]) add(pole(0.05, 1.3, x + a, -0.9, z + b), WOOD)
  add(box(1.12, 0.07, 1.12, x, 0.38, z), LIGHT_WOOD)
  add(box(0.8, 0.72, 0.74, x - 0.06, 0.77, z - 0.06), 0x5cb8d6)
  for (const a of [-0.4, 0.4]) for (const b of [-0.37, 0.37]) add(box(0.07, 0.74, 0.07, x - 0.06 + a, 0.77, z - 0.06 + b), CREAM)
  // the roof: a pyramid with red and white sides
  for (let i = 0; i < 8; i++) add(new THREE.ConeGeometry(0.74, 0.46, 1, 1, true, (i / 8) * Math.PI * 2, Math.PI / 4).translate(x - 0.06, 1.35, z - 0.06), i % 2 ? CREAM : RED)
  add(box(0.26, 0.48, 0.03, x + 0.1, 0.66, z + 0.325), 0x8a5a34)
  lamp(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 16).rotateX(Math.PI / 2).translate(x - 0.22, 0.86, z + 0.325))
  add(new THREE.TorusGeometry(0.1, 0.022, 8, 18).translate(x - 0.22, 0.86, z + 0.335), 0xf2b632)
  // a life ring at the side and a copper diving helmet on the porch
  for (let i = 0; i < 8; i++) add(new THREE.TorusGeometry(0.13, 0.042, 8, 4, Math.PI / 4).rotateZ((i * Math.PI) / 4).rotateY(Math.PI / 2).translate(x + 0.38, 0.82, z - 0.06), i % 2 ? CREAM : RED)
  add(bulb(0.12, x + 0.38, 0.55, z + 0.4), 0xd98a4a)
  add(new THREE.CylinderGeometry(0.13, 0.15, 0.06, 14).translate(x + 0.38, 0.44, z + 0.4), 0xf2b632)
  add(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 12).rotateX(Math.PI / 2).translate(x + 0.38, 0.56, z + 0.51), 0x9fe3f5)
}
export function BetterPier({ level, ...props }) {
  return level > 1 && <Parts key={level} make={level > 2 ? hut : lanterns} position={[PIER.x, 0, PIER.z]} rotation-y={PIER.turn} {...props} />
}

// ---- The beach of the crates: flags on a rope, then a crane ----
function bunting({ add, raw }) {
  const [a, b] = [[-0.85, 1.5, -0.42], [0.95, 1.5, -0.42]]
  for (const p of [a, b]) {
    add(pole(0.035, 1.6, p[0], -0.1, p[2]), WOOD)
    add(bulb(0.06, p[0], 1.54, p[2]), 0xffc83c)
  }
  raw(rope(a, b, 0.24))
  for (let i = 0; i < 7; i++) {
    const [x, y, z] = between(a, b, (i + 0.75) / 7.5, 0.24)
    const flag = new THREE.BufferGeometry()
    flag.setAttribute('position', new THREE.Float32BufferAttribute([x - 0.085, y, z, x + 0.085, y, z, x, y - 0.22, z + 0.03], 3))
    flag.setAttribute('uv', new THREE.Float32BufferAttribute(6, 2))
    flag.computeVertexNormals()
    add(flag, COLORS[i % COLORS.length])
  }
}
function crane(tools) {
  const { add } = tools
  bunting(tools)
  const [x, z] = [1.3, 0.05]
  add(box(0.5, 0.12, 0.5, x, 0.03, z), WOOD)
  add(box(0.13, 1.75, 0.13, x, 0.9, z), LIGHT_WOOD)
  add(new THREE.BoxGeometry(1.15, 0.1, 0.1).rotateZ(-0.22).translate(x - 0.38, 1.8, z), LIGHT_WOOD)
  add(new THREE.BoxGeometry(0.62, 0.07, 0.07).rotateZ(-0.95).translate(x - 0.2, 1.48, z), WOOD)
  add(new THREE.CylinderGeometry(0.1, 0.1, 0.09, 14).rotateX(Math.PI / 2).translate(x - 0.92, 1.92, z), 0xf2b632)
  add(new THREE.CylinderGeometry(0.13, 0.13, 0.2, 14).rotateX(Math.PI / 2).translate(x, 0.55, z + 0.13), 0xf2b632)
  add(pole(0.012, 0.62, x - 0.92, 1.28, z), 0x6b5a45)
  add(box(0.26, 0.26, 0.26, x - 0.92, 1.13, z), 0xffc83c)
  for (const y of [1.01, 1.25]) add(box(0.29, 0.04, 0.29, x - 0.92, y, z), 0xb9782f)
}
export function BetterBeach({ level, spot, ...props }) {
  return level > 1 && <Parts key={level} make={level > 2 ? crane : bunting} position={[spot.pile.x, heightAt(spot.pile.x, spot.pile.z), spot.pile.z]} rotation-y={spot.turn} {...props} />
}

// ---- The picnic table: a string of lights, then a striped roof ----
const POLES = [[-1.08, 0.86], [1.08, 0.86], [1.08, -0.96], [-1.08, -0.96]]
const TOP = 1.52
function lights({ add, raw, lamp }) {
  POLES.forEach(([x, z], i) => {
    add(pole(0.035, TOP + 0.12, x, -0.1, z), WOOD)
    const next = POLES[(i + 1) % 4]
    const [a, b] = [[x, TOP, z], [next[0], TOP, next[1]]]
    raw(rope(a, b, 0.2))
    for (let k = 1; k < 7; k++) {
      const [bx, by, bz] = between(a, b, k / 7, 0.2)
      lamp(bulb(0.045, bx, by - 0.045, bz))
    }
  })
}
function roof(tools) {
  lights(tools)
  const bands = 9
  const w = 2.4 / bands
  for (let i = 0; i < bands; i++)
    for (const s of [-1, 1]) {
      const x = -1.2 + (i + 0.5) * w
      const color = i % 2 ? CREAM : RED
      tools.add(new THREE.BoxGeometry(w, 0.03, 1.1).rotateX(s * 0.38).translate(x, TOP + 0.27, -0.05 + s * 0.5), color)
      // the scalloped edge
      tools.add(new THREE.CylinderGeometry(w / 2, w / 2, 0.025, 10, 1, false, Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).rotateZ(Math.PI).translate(x, TOP + 0.07, -0.05 + s * 1.01), color)
    }
  tools.add(new THREE.CylinderGeometry(0.03, 0.03, 2.44, 8).rotateZ(Math.PI / 2).translate(0, TOP + 0.48, -0.05), WOOD)
}
export function BetterTable({ level, ...props }) {
  return level > 1 && <Parts key={level} make={level > 2 ? roof : lights} position={[TABLE.x, heightAt(TABLE.x, TABLE.z), TABLE.z]} {...props} />
}
