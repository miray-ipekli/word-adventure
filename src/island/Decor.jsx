// How the decorations of the shop look. Some come from the model packs, the others are built here from
// simple shapes; each of those is one painted mesh, so an island full of them stays quick.
import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Copies, flowerGeometry, Model, ModelCopies, paint } from './Things.jsx'
import { Motes } from './Particles.jsx'
import { bump } from './bumps.js'
import { decorKind } from '../lib/decor.js'
import { heightAt } from './terrain.js'

const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z)
const tube = (top, bottom, h, y, sides = 10) => new THREE.CylinderGeometry(top, bottom, h, sides).translate(0, y, 0)
const ball = (r, x, y, z) => new THREE.IcosahedronGeometry(r, 1).translate(x, y, z)
const join = (parts) => {
  const list = parts.map(([g, color]) => {
    const p = paint(g, color)
    p.computeVertexNormals()
    return p
  })
  return mergeGeometries(list)
}
const PETALS = [0xff8fb1, 0xffffff, 0xffb347, 0xc7a0ff, 0xff7a6b]
const WOOD = 0xa8713f
const LIGHT_WOOD = 0xd79e63

const SHAPES = {
  flowers() {
    const parts = [[tube(0.2, 0.23, 0.04, 0.02, 14), 0x8a5a34]]
    const list = parts.map(([g, c]) => paint(g, c))
    for (let i = 0; i < 9; i++) {
      const r = i ? 0.15 : 0
      const f = flowerGeometry().scale(1.25, 1.25 + (i % 3) * 0.2, 1.25)
      const c = f.attributes.color
      const p = new THREE.Color(PETALS[i % PETALS.length])
      for (let k = 0; k < c.count; k++) if (c.getX(k) > 0.99 && c.getZ(k) > 0.99) c.setXYZ(k, p.r, p.g, p.b)
      list.push(f.rotateY(i).translate(Math.cos(i * 0.785) * r, 0.03, Math.sin(i * 0.785) * r))
    }
    return mergeGeometries(list.map((g) => (g.computeVertexNormals(), g)))
  },
  sunflower() {
    const parts = [[tube(0.022, 0.028, 0.8, 0.4, 6), 0x4f9e42]]
    for (const s of [-1, 1]) parts.push([new THREE.SphereGeometry(0.11, 8, 6).scale(1, 0.2, 0.5).rotateZ(s * 0.5).translate(s * 0.11, 0.36 + s * 0.05, 0), 0x67b455])
    for (let i = 0; i < 12; i++) parts.push([new THREE.SphereGeometry(0.075, 6, 5).scale(1.25, 0.55, 0.3).translate(0.18, 0, 0).rotateZ((i * Math.PI) / 6).rotateX(-0.3).translate(0, 0.86, 0.04), i % 2 ? 0xffc52e : 0xffd95c])
    parts.push([new THREE.SphereGeometry(0.12, 10, 8).scale(1, 1, 0.45).rotateX(-0.3).translate(0, 0.86, 0.06), 0x6b4022])
    return join(parts)
  },
  flag() {
    const cloth = new THREE.PlaneGeometry(0.52, 0.32, 8, 1).translate(0.28, 1.12, 0)
    const p = cloth.attributes.position
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 11) * 0.045 * p.getX(i) * 2)
    return join([[tube(0.022, 0.028, 1.34, 0.67, 8), 0xf7f2e6], [ball(0.045, 0, 1.36, 0), 0xffc83c], [tube(0.11, 0.13, 0.06, 0.03, 12), 0x8d99a8], [cloth, 0xe8604c]])
  },
  bench: () =>
    join([
      [box(0.72, 0.05, 0.24, 0, 0.2, 0), 0xc98f55],
      [new THREE.BoxGeometry(0.72, 0.17, 0.04).rotateX(-0.15).translate(0, 0.38, -0.13), LIGHT_WOOD],
      ...[-0.28, 0.28].map((x) => [box(0.05, 0.2, 0.22, x, 0.1, 0), 0x4d5a6b]),
    ]),
  sandcastle() {
    const sand = 0xf0cd86
    const parts = [[box(0.44, 0.2, 0.44, 0, 0.1, 0), 0xe6bd72], [tube(0.12, 0.15, 0.3, 0.33, 10), sand], [new THREE.ConeGeometry(0.14, 0.15, 10).translate(0, 0.55, 0), 0xe0b166]]
    for (const x of [-1, 1]) for (const z of [-1, 1]) parts.push([tube(0.09, 0.11, 0.32, 0.16, 8).translate(x * 0.24, 0, z * 0.24), sand], [new THREE.ConeGeometry(0.105, 0.13, 8).translate(x * 0.24, 0.38, z * 0.24), 0xe0b166])
    parts.push([box(0.1, 0.13, 0.02, 0, 0.07, 0.225), 0x9a6f35], [tube(0.008, 0.008, 0.2, 0.7, 4), WOOD], [box(0.12, 0.08, 0.012, 0.065, 0.76, 0), 0xe8604c])
    return join(parts)
  },
  campfire() {
    const parts = []
    for (let i = 0; i < 9; i++) parts.push([ball(0.065, Math.cos(i * 0.698) * 0.26, 0.035, Math.sin(i * 0.698) * 0.26), i % 2 ? 0x8d99a8 : 0xa9b3bf])
    for (let i = 0; i < 4; i++) parts.push([new THREE.CylinderGeometry(0.035, 0.035, 0.4, 7).rotateZ(1.15).translate(0.06, 0.1, 0).rotateY(i * 1.571 + 0.4), i % 2 ? 0x7a4c2a : 0x94623a])
    return join(parts)
  },
  umbrella() {
    const parts = [[tube(0.022, 0.022, 1.15, 0.57, 7), 0xf7f2e6]]
    for (let i = 0; i < 8; i++) parts.push([new THREE.ConeGeometry(0.62, 0.3, 3, 1, true, (i * Math.PI) / 4, Math.PI / 4).translate(0, 1.12, 0), i % 2 ? 0xffffff : 0xff6f61])
    parts.push([ball(0.04, 0, 1.29, 0), 0xffc83c], [box(0.34, 0.02, 0.8, 0.34, 0.015, 0.1), 0x4fb8e8], [box(0.34, 0.022, 0.1, 0.34, 0.016, 0.36), 0xffffff], [box(0.34, 0.022, 0.1, 0.34, 0.016, -0.16), 0xffffff], [ball(0.1, -0.3, 0.1, 0.25), 0xffd23f])
    return join(parts)
  },
  swing() {
    const parts = [[new THREE.CylinderGeometry(0.035, 0.035, 1.2, 8).rotateZ(Math.PI / 2).translate(0, 1.05, 0), 0xe8604c]]
    for (const x of [-0.56, 0.56]) for (const s of [-1, 1]) parts.push([new THREE.CylinderGeometry(0.03, 0.035, 1.12, 7).rotateX(s * 0.32).translate(x, 0.53, s * 0.175 * -1), 0x4fb8e8])
    return join(parts)
  },
  seat: () => join([[box(0.32, 0.035, 0.15, 0, -0.76, 0), 0xffc83c], ...[-0.13, 0.13].map((x) => [box(0.014, 0.76, 0.014, x, -0.38, 0), 0x6b7684])]),
  balloon() {
    const parts = []
    const outline = []
    for (let i = 0; i <= 12; i++) {
      const a = (i / 12) * Math.PI * 0.86
      outline.push(new THREE.Vector2(Math.sin(a) * 0.58 * (a > 1.6 ? 1 - (a - 1.6) * 0.16 : 1), Math.cos(a) * (a > Math.PI / 2 ? 0.8 : 0.6)))
    }
    const colors = [0xff6f61, 0xffc83c, 0x4fb8e8, 0xffffff]
    for (let i = 0; i < 12; i++) parts.push([new THREE.LatheGeometry(outline, 2, (i * Math.PI) / 6, Math.PI / 6).translate(0, 1.95, 0), colors[i % 4]])
    parts.push([box(0.26, 0.2, 0.26, 0, 0.82, 0), 0xb98252], [box(0.3, 0.04, 0.3, 0, 0.93, 0), 0x8a5a34])
    for (const x of [-0.11, 0.11]) for (const z of [-0.11, 0.11]) parts.push([box(0.012, 0.38, 0.012, x * 1.2, 1.1, z * 1.2), 0x6b4a2c])
    return join(parts)
  },
  rope: () => join([[tube(0.01, 0.01, 0.76, 0.38, 5), 0x8a6a45], [box(0.09, 0.09, 0.09, 0, 0.045, 0), 0x6b7684]]),
  boat() {
    const s = new THREE.Shape()
    s.moveTo(-0.75, 0.32)
    s.quadraticCurveTo(-0.6, -0.12, -0.1, -0.14)
    s.lineTo(0.4, -0.12)
    s.quadraticCurveTo(0.85, 0, 1, 0.42)
    s.quadraticCurveTo(0.2, 0.2, -0.75, 0.32)
    const sail = new THREE.Shape()
    sail.moveTo(0, 0)
    sail.lineTo(0.72, 0.05)
    sail.quadraticCurveTo(0.4, 0.8, 0, 1.25)
    const jib = new THREE.Shape()
    jib.moveTo(0, 0.02)
    jib.lineTo(-0.52, 0.05)
    jib.quadraticCurveTo(-0.2, 0.5, 0, 1)
    return join([
      [new THREE.ExtrudeGeometry(s, { depth: 0.46, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.08, bevelSegments: 2 }).translate(0, 0, -0.23), 0x3f8fd6],
      [box(1.15, 0.05, 0.42, 0.02, 0.24, 0), 0xf7e4c0],
      [box(0.05, 1.5, 0.05, 0.08, 0.92, 0), 0x8a5a34],
      [new THREE.ExtrudeGeometry(sail, { depth: 0.02, bevelEnabled: false }).translate(0.12, 0.42, 0), 0xffffff],
      [new THREE.ExtrudeGeometry(jib, { depth: 0.02, bevelEnabled: false }).translate(0.04, 0.42, 0), 0xffc83c],
    ])
  },
  fountain() {
    const stone = 0xb9c2cc
    const rim = 0xd5dbe2
    const basin = new THREE.LatheGeometry([[0.6, 0], [0.66, 0.05], [0.66, 0.24], [0.56, 0.24], [0.56, 0.1], [0, 0.1]].map(([x, y]) => new THREE.Vector2(x, y)), 28)
    const bowl = new THREE.LatheGeometry([[0, 0.58], [0.1, 0.58], [0.31, 0.7], [0.31, 0.75], [0.27, 0.75], [0.1, 0.66], [0, 0.66]].map(([x, y]) => new THREE.Vector2(x, y)), 22)
    return join([[basin, stone], [new THREE.TorusGeometry(0.61, 0.045, 6, 28).rotateX(Math.PI / 2).translate(0, 0.25, 0), rim], [tube(0.08, 0.13, 0.52, 0.35, 12), stone], [bowl, rim], [tube(0.035, 0.05, 0.2, 0.78, 8), stone]])
  },
}

const made = {}
const shape = (name) => (made[name] ??= SHAPES[name]())
let painted
const material = () => (painted ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }))
const Painted = ({ name, ...props }) => <mesh geometry={shape(name)} material={material()} castShadow receiveShadow {...props} />

const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
// Calls `move(object, seconds)` on every picture.
function Moving({ move, children, ...props }) {
  const ref = useRef()
  const beat = useMemo(() => Math.random() * 6, [])
  useFrame(({ clock }) => !still() && move(ref.current, clock.elapsedTime + beat))
  return (
    <group ref={ref} {...props}>
      {children}
    </group>
  )
}

const FLAME = [[0, 0.3, 0]]
const FLAMES = [[[2.6, 0.42, 0.06], 0.12, 0.36, 0], [[3.2, 1.35, 0.12], 0.08, 0.26, 0.05], [[3.6, 2.8, 1.1], 0.045, 0.16, 0.09]] // brighter than white, so the fire glows
const Fire = () => (
  <Moving move={(o, t) => o.scale.set(1 + Math.sin(t * 9) * 0.08, 1 + Math.sin(t * 13) * 0.14, 1 + Math.cos(t * 11) * 0.08)}>
    {FLAMES.map(([color, r, h, z]) => (
      <mesh key={r} position={[0, 0.08 + h / 2, z]}>
        <coneGeometry args={[r, h, 7]} />
        <meshBasicMaterial color={color} />
      </mesh>
    ))}
  </Moving>
)

const DROPS = Array.from({ length: 26 }, (_, i) => ({ a: i * 2.4, beat: (i * 0.73 + (i % 3) * 0.21) % 1 }))
const RIPPLE = new THREE.Vector2(0.25, 0.25)
const spot = new THREE.Matrix4()
// Drops rise from the top and fall in arcs; all of them are drawn in one step.
function Drops() {
  const ref = useRef()
  const move = (t) => {
    DROPS.forEach((d, i) => {
      const k = (t * 0.75 + d.beat) % 1
      spot.makeTranslation(Math.cos(d.a) * k * 0.46, 0.88 + 1.35 * k - 2.05 * k * k, Math.sin(d.a) * k * 0.46)
      ref.current.setMatrixAt(i, spot)
    })
    ref.current.instanceMatrix.needsUpdate = true
  }
  useLayoutEffect(() => move(0), [])
  useFrame(({ clock }) => !still() && move(clock.elapsedTime))
  return (
    <instancedMesh ref={ref} args={[null, null, DROPS.length]} frustumCulled={false}>
      <icosahedronGeometry args={[0.028, 0]} />
      <meshBasicMaterial color="#c8f3ff" />
    </instancedMesh>
  )
}

function Water() {
  return (
    <>
      {[[0.56, 0.2], [0.28, 0.735]].map(([r, y]) => (
        <mesh key={r} rotation-x={-Math.PI / 2} position-y={y}>
          <circleGeometry args={[r, 24]} />
          <meshStandardMaterial color="#5fd0ee" roughness={0.06} normalMap={bump('water')} normalScale={RIPPLE} />
        </mesh>
      ))}
      <Drops />
    </>
  )
}

const PACK = {
  palm: ['palm', 1],
  plant: ['bush', 1.7],
  rock: ['rock_single_C', 2.2],
  tree: ['tree_single_A', 1.25],
  fence: ['fence_wood_straight', 0.75],
  barrel: ['barrel', 1.6],
  crate: ['crate_A_big', 1.6],
  hydrant: ['firehydrant', 2],
  wheelbarrow: ['wheelbarrow', 1.5],
  lamp: ['streetlight', 1.15],
  gazebo: ['tent', 1.6],
  taxi: ['car_taxi', 1.15],
}

// One decoration, standing at (0, 0, 0).
export function Thing({ kind }) {
  if (PACK[kind]) return <Model name={PACK[kind][0]} scale={PACK[kind][1]} />
  if (kind === 'swing')
    return (
      <>
        <Painted name="swing" />
        <Moving position-y={1.04} move={(o, t) => (o.rotation.x = Math.sin(t * 1.8) * 0.32)}>
          <Painted name="seat" />
        </Moving>
      </>
    )
  if (kind === 'balloon')
    return (
      <>
        <Painted name="rope" />
        <Moving move={(o, t) => ((o.position.y = Math.sin(t * 0.9) * 0.06), (o.rotation.z = Math.sin(t * 0.7) * 0.03))}>
          <Painted name="balloon" />
        </Moving>
      </>
    )
  if (kind === 'boat')
    return (
      <Moving move={(o, t) => ((o.position.y = 0.02 + Math.sin(t * 1.3) * 0.035), (o.rotation.z = Math.sin(t * 1.1) * 0.05))}>
        <Painted name="boat" />
      </Moving>
    )
  return (
    <>
      <Painted name={kind} />
      {kind === 'campfire' && (
        <>
          <Fire />
          <Motes kind="sparks" at={FLAME} />
          <Motes kind="smoke" at={FLAME} />
        </>
      )}
      {kind === 'fountain' && <Water />}
    </>
  )
}

const groundAt = (x, z) => Math.max(0, heightAt(x, z))

// Unseen, but it catches the taps: a finger would miss a thin lamp or go between the planks of a bench.
const TALL = { lamp: 1.3, flag: 1.3, palm: 1.6, tree: 1.2, swing: 1.1, balloon: 2.4, umbrella: 1.2, boat: 1.4, fountain: 1, gazebo: 1, sunflower: 0.9 }
const area = new THREE.Object3D()
function TapAreas({ items, onTap }) {
  const ref = useRef()
  useLayoutEffect(() => {
    items.forEach((d, i) => {
      const r = Math.max(0.36, decorKind(d.kind).r)
      const h = TALL[d.kind] ?? 0.6
      area.position.set(d.x, groundAt(d.x, d.z) + h / 2, d.z)
      area.scale.set(r, h, r)
      area.updateMatrix()
      ref.current.setMatrixAt(i, area.matrix)
    })
    ref.current.computeBoundingSphere()
  }, [items])
  return (
    <instancedMesh
      ref={ref}
      args={[null, null, items.length]}
      onClick={(e) => {
        if (e.delta > 8 || !onTap) return
        e.stopPropagation()
        onTap(items[e.instanceId].id)
      }}
    >
      <cylinderGeometry args={[1, 1, 1, 8]} />
      <meshBasicMaterial visible={false} />
    </instancedMesh>
  )
}

// What stands on the island; a tap opens its card. All things of a kind that does not move are drawn in
// one step, so a full island stays quick.
const MOVING = ['swing', 'balloon', 'boat', 'campfire', 'fountain']
export function Decorations({ items, hidden, onTap }) {
  const shown = items.filter((d) => !hidden(d))
  const key = shown.map((d) => d.id).join()
  const { moving, kinds } = useMemo(() => {
    const kinds = {}
    for (const d of shown) if (!MOVING.includes(d.kind)) (kinds[d.kind] ??= []).push({ ...d, y: groundAt(d.x, d.z), scale: PACK[d.kind]?.[1] ?? 1 })
    return { kinds: Object.entries(kinds), moving: shown.filter((d) => MOVING.includes(d.kind)) }
  }, [items, key])
  return (
    <>
      {kinds.map(([kind, list]) => (PACK[kind] ? <ModelCopies key={kind} name={PACK[kind][0]} items={list} /> : <Copies key={kind} geometry={shape(kind)} material={material()} items={list} />))}
      {moving.map((d) => (
        <group key={d.id} position={[d.x, groundAt(d.x, d.z), d.z]} rotation-y={d.turn}>
          <Thing kind={d.kind} />
        </group>
      ))}
      {items.length > 0 && <TapAreas key={items.length} items={items} onTap={onTap} />}
    </>
  )
}

// The decoration that is being placed, on a ring that is green where it fits and red where it does not.
export function Ghost({ kind, x, z, turn, r, fits }) {
  const ref = useRef()
  useFrame(({ clock }) => {
    if (!still()) ref.current.position.y = 0.05 + Math.abs(Math.sin(clock.elapsedTime * 3)) * 0.06
  })
  const size = Math.max(0.4, r * 1.15)
  return (
    <group position={[x, groundAt(x, z), z]}>
      <group ref={ref} rotation-y={turn}>
        <Thing kind={kind} />
      </group>
      <mesh rotation-x={-Math.PI / 2} position-y={0.04} renderOrder={5}>
        <ringGeometry args={[size, size + 0.09, 36]} />
        <meshBasicMaterial color={fits ? '#1fa85a' : '#e5484d'} depthTest={false} transparent />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.035} renderOrder={4}>
        <circleGeometry args={[size, 36]} />
        <meshBasicMaterial color={fits ? '#7fe3a5' : '#ff9d97'} opacity={0.35} transparent depthWrite={false} />
      </mesh>
    </group>
  )
}
