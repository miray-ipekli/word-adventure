// The three mini games as places on the island. The rules live in the game components; these scenes
// only read `scene.current`, which the games write: { depth, at, crate, caught, worth }.
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { DIVES } from '../lib/games.js'
import { DEEP, diveLevel, heightAt, random, TABLE } from './terrain.js'
import { Bench, Box, Model, paint } from './Things.jsx'
import Pip3D from './Pip3D.jsx'

const { damp, lerp } = THREE.MathUtils
const helper = new THREE.Object3D()

// ---------- Falling words ----------

const CRATE = 0.85
const WOODEN = [0xdca05c, 0xa8692f]
const PILE = 14

// Where the caught crates end up: rows of three, two and one, then a second pile behind it.
export function pileSlot(n) {
  const [row, x] = [[0, -1], [0, 0], [0, 1], [1, -0.5], [1, 0.5], [2, 0]][n % 6]
  return { x: x * 0.5, y: row * 0.44, z: -Math.floor(n / 6) * 0.5, turn: Math.sin(n * 7) * 0.12 }
}
const SMALL = 0.52 // of the size in the air

function Chute() {
  const geometry = useMemo(() => {
    const parts = []
    const bands = 8
    for (let i = 0; i < bands; i++) parts.push(paint(new THREE.SphereGeometry(0.72, 4, 8, (i / bands) * Math.PI * 2, (Math.PI * 2) / bands, 0, Math.PI * 0.42), i % 2 ? 0xfffdf7 : 0xff6b5b))
    for (let i = 0; i < 4; i++) {
      const a = ((i + 0.5) / 4) * Math.PI * 2
      const from = new THREE.Vector3(Math.cos(a) * 0.68, 0.2, Math.sin(a) * 0.68)
      const to = new THREE.Vector3(Math.cos(a) * 0.3, -0.72, Math.sin(a) * 0.3)
      const rope = new THREE.CylinderGeometry(0.009, 0.009, from.distanceTo(to), 4)
      rope.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), from.clone().sub(to).normalize()))
      parts.push(paint(rope.translate(...from.add(to).multiplyScalar(0.5).toArray()), 0x6b5a45))
    }
    const g = mergeGeometries(parts)
    g.computeVertexNormals()
    return g
  }, [])
  useEffect(() => () => geometry.dispose(), [geometry])
  return (
    <mesh geometry={geometry} castShadow>
      <meshStandardMaterial vertexColors roughness={0.85} side={THREE.DoubleSide} />
    </mesh>
  )
}

export function Crates({ scene, spot, onLabel }) {
  const crate = useRef()
  const sway = useRef()
  const chute = useRef()
  const ring = useRef()
  const label = useRef()
  const pile = useRef()
  const kinds = useRef()
  const was = useRef({ state: null, since: 0, from: new THREE.Vector3() })
  const base = { x: spot.pile.x, y: heightAt(spot.pile.x, spot.pile.z), z: spot.pile.z }
  const place = (n, out = new THREE.Vector3()) => {
    const s = pileSlot(n)
    return out.set(base.x + Math.cos(spot.turn) * s.x + Math.sin(spot.turn) * s.z, base.y + s.y, base.z - Math.sin(spot.turn) * s.x + Math.cos(spot.turn) * s.z)
  }
  useFrame(({ clock }) => {
    const s = scene.current
    const w = was.current
    const t = clock.elapsedTime
    if (s.crate !== w.state) {
      was.current = { state: s.crate, since: t, from: crate.current.position.clone() }
      if (s.crate === 'fall') crate.current.scale.setScalar(1)
    }
    const { state, since, from } = was.current
    const ago = t - since
    crate.current.visible = !!state
    kinds.current.children.forEach((c) => (c.visible = c.userData.worth === (s.worth ?? 1)))
    ring.current.visible = state === 'lost' && ago > 0.3 && ago < 1.5
    // The one that is still in the air is not on the pile yet.
    const lying = s.caught - (state === 'caught' ? 1 : 0)
    pile.current.children.forEach((c, i) => (c.visible = i < lying))
    if (!state) return
    const p = crate.current.position
    if (state === 'fall') {
      p.set(spot.crate.x, lerp(spot.top, 0.05, s.at), spot.crate.z)
      sway.current.rotation.z = Math.sin(t * 1.65) * 0.07
    } else if (state === 'caught') {
      const k = Math.min(1, ago / 0.55)
      p.lerpVectors(from, place(Math.min(s.caught - 1, PILE - 1), helper.position), k)
      p.y += Math.sin(k * Math.PI) * 1.1
      crate.current.scale.setScalar(lerp(1, SMALL, k))
      sway.current.rotation.z = 0
    } else {
      const k = Math.min(1, ago / 0.35)
      p.y = ago < 0.35 ? lerp(from.y, 0, k * k) : -0.55 * Math.min(1, (ago - 0.35) / 1.1) + Math.sin(t * 5) * 0.03
      sway.current.rotation.z = damp(sway.current.rotation.z, 0.3, 4, 0.016)
      ring.current.scale.setScalar(0.4 + (ago - 0.3) * 1.5)
      ring.current.material.opacity = 0.9 * (1 - (ago - 0.3) / 1.2)
    }
    const open = state === 'fall' ? 1 : Math.max(0.001, 1 - ago / 0.35)
    chute.current.scale.set(open, open, open)
    chute.current.position.y = 1.62 + (state === 'fall' ? 0 : ago * 1.6)
    // The word stays where it can be read, also when the crate is under water or on the pile.
    label.current.position.set(spot.crate.x, state === 'fall' ? p.y + 0.42 : Math.max(0.75, from.y + 0.42), spot.crate.z)
  })
  return (
    <>
      <group ref={crate} visible={false} rotation-y={spot.turn}>
        <group ref={sway}>
          <group ref={kinds}>
            <Cube userData={PLAIN} />
            <Cube userData={GOLD} colors={[0xffcf3d, 0xc98a10]} shine={0.35} />
            <Cube userData={TREASURE} colors={[0x9b6bf0, 0xffcf3d]} shine={0.3} />
          </group>
          <group ref={chute} position-y={1.62}>
            <Chute />
          </group>
        </group>
      </group>
      <group ref={label}>
        <Html center zIndexRange={[20, 0]} pointerEvents="none">
          <div className="crate-slot" ref={onLabel} />
        </Html>
      </group>
      <mesh ref={ring} rotation-x={-Math.PI / 2} position={[spot.crate.x, 0.06, spot.crate.z]} visible={false}>
        <ringGeometry args={[0.72, 0.95, 40]} />
        <meshBasicMaterial color="#ffffff" transparent depthWrite={false} />
      </mesh>
      <group ref={pile}>
        {Array.from({ length: PILE }, (_, i) => (
          <group key={i} position={place(i)} rotation-y={spot.turn + pileSlot(i).turn} scale={SMALL} visible={false}>
            <Cube />
          </group>
        ))}
      </group>
    </>
  )
}

// What a crate is worth decides how it looks (falling.js).
const PLAIN = { worth: 1 }
const GOLD = { worth: 2 }
const TREASURE = { worth: 5 }

// A wooden crate with darker edges, standing on its bottom.
function Cube({ colors: [side, edge] = WOODEN, shine = 0, ...props }) {
  const geometry = useMemo(() => {
    const c = CRATE
    const parts = [paint(new THREE.BoxGeometry(c * 0.94, c * 0.94, c * 0.94), side)]
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        const h = (c / 2) * 0.94
        parts.push(paint(new THREE.BoxGeometry(c, 0.1, 0.1).translate(0, a * h, b * h), edge))
        parts.push(paint(new THREE.BoxGeometry(0.1, c, 0.1).translate(a * h, 0, b * h), edge))
        parts.push(paint(new THREE.BoxGeometry(0.1, 0.1, c).translate(a * h, b * h, 0), edge))
      }
    const g = mergeGeometries(parts).translate(0, c / 2, 0)
    g.computeVertexNormals()
    return g
  }, [side, edge])
  useEffect(() => () => geometry.dispose(), [geometry])
  return (
    <mesh geometry={geometry} castShadow receiveShadow {...props}>
      <meshStandardMaterial vertexColors roughness={shine ? 0.35 : 0.9} emissive="#ffb020" emissiveIntensity={shine * 0.5} />
    </mesh>
  )
}

// ---------- Memory cards ----------

// The table grows with the board; the cards themselves are drawn by the game into the slot on top.
export function PicnicTable({ view, playing, onSlot, onTap }) {
  const { w, d, ppu } = view
  const y = heightAt(TABLE.x, TABLE.z)
  const [long, deep] = [w + 0.18, d + 0.5]
  const planks = Math.round(deep / 0.22)
  const step = deep / planks
  return (
    <group
      position={[TABLE.x, y, TABLE.z]}
      onClick={(e) => {
        e.stopPropagation()
        onTap()
      }}
    >
      <group position-z={-0.16}>
        {Array.from({ length: planks }, (_, i) => (
          <Box key={i} color={['#c98a4e', '#d2955a', '#c08248'][i % 3]} size={[long, 0.06, step - 0.012]} position={[0, TABLE.height - 0.03, (i + 0.5) * step - deep / 2]} />
        ))}
        {[-1, 1].flatMap((a) => [-1, 1].map((b) => <Box key={`${a}${b}`} color="#8a5a34" size={[0.09, TABLE.height, 0.09]} position={[a * (long / 2 - 0.15), TABLE.height / 2 - 0.03, b * (deep / 2 - 0.15)]} />))}
      </group>
      {playing && (
        <Html transform position={[0, TABLE.height + 0.012, 0]} rotation-x={-Math.PI / 2} distanceFactor={400 / ppu} zIndexRange={[20, 0]}>
          <div className="table-slot" ref={onSlot} style={{ width: Math.round(w * ppu), height: Math.round(d * ppu) }} />
        </Html>
      )}
    </group>
  )
}

export function TableBenches({ view }) {
  return [-1, 1].map((s) => <Bench key={s} x={TABLE.x + s * (view.w / 2 + 0.36)} z={TABLE.z} turn={-s * (Math.PI / 2)} />)
}

// ---------- Treasure dive ----------

const SHALLOW = new THREE.Color('#43c3dc')
const DARK = new THREE.Color('#0d3f7a')
const ABYSS = new THREE.Color('#0a1f52') // the deep sea of the best pier
const now = new THREE.Color()

const FISH = [
  ['#ffb347', '#f0862a', -1.6, -2.4, 0.5, 1],
  ['#ff7a8a', '#d94f66', -3.4, -3.2, -0.42, 0.75],
  ['#ffd84d', '#e0a51d', -5.2, -2.2, 0.38, 0.8],
  ['#7fe0d2', '#36ab9d', -6.6, -3.6, -0.55, 1.25],
  ['#ffb347', '#f0862a', -8.4, -2.6, -0.4, 0.7],
  ['#c7a0ff', '#8f62d9', -9.6, -3, 0.5, 1],
  ['#ff7a8a', '#d94f66', -11.4, -2.4, 0.36, 0.85],
  ['#ffd84d', '#e0a51d', -13, -3.4, -0.45, 1.1],
  ['#7fe0d2', '#36ab9d', -14.6, -2.6, 0.4, 0.8],
]

function Fish({ body, fin, y, z, speed, size, phase }) {
  const ref = useRef()
  const tail = useRef()
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const span = 14
    const x = ((((t * speed + phase) % span) + span) % span) - span / 2
    ref.current.position.set(x, y + Math.sin(t * 0.9 + phase) * 0.18, z)
    tail.current.rotation.y = Math.sin(t * 8 + phase) * 0.45
  })
  return (
    <group ref={ref} rotation-y={speed > 0 ? 0 : Math.PI} scale={size}>
      <mesh scale={[0.34, 0.21, 0.13]}>
        <sphereGeometry args={[1, 18, 12]} />
        <meshStandardMaterial color={body} roughness={0.6} />
      </mesh>
      <group ref={tail} position-x={-0.3}>
        <mesh position-x={-0.12} rotation-z={-Math.PI / 2} scale={[1, 1, 0.3]}>
          <coneGeometry args={[0.16, 0.26, 8]} />
          <meshStandardMaterial color={fin} />
        </mesh>
      </group>
      <mesh position={[0, 0.2, 0]} rotation-z={0.5} scale={[1, 1, 0.3]}>
        <coneGeometry args={[0.11, 0.2, 6]} />
        <meshStandardMaterial color={fin} />
      </mesh>
      {[-1, 1].map((s) => (
        <group key={s} position={[0.2, 0.05, s * 0.095]}>
          <mesh scale={0.05}>
            <sphereGeometry args={[1, 10, 8]} />
            <meshStandardMaterial color="#ffffff" />
          </mesh>
          <mesh scale={0.028} position={[0.012, 0, s * 0.034]}>
            <sphereGeometry args={[1, 8, 6]} />
            <meshStandardMaterial color="#13233f" />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function Jelly({ x, y, z, color, phase }) {
  const ref = useRef()
  useFrame(({ clock }) => {
    const t = clock.elapsedTime + phase
    ref.current.position.y = y + Math.sin(t * 0.7) * 0.45
    const k = Math.sin(t * 2.1) * 0.08
    ref.current.scale.set(1 + k, 1 - k, 1 + k)
  })
  return (
    <group ref={ref} position={[x, y, z]}>
      <mesh>
        <sphereGeometry args={[0.34, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.35} transparent opacity={0.85} side={THREE.DoubleSide} />
      </mesh>
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh key={i} position={[Math.cos(i * 1.26) * 0.18, -0.33, Math.sin(i * 1.26) * 0.18]} rotation-z={Math.cos(i * 1.26) * 0.18}>
          <cylinderGeometry args={[0.02, 0.008, 0.6, 5]} />
          <meshStandardMaterial color="#f0d2ff" transparent opacity={0.75} />
        </mesh>
      ))}
    </group>
  )
}

// Bubbles that rise all the way through the water around the camera.
function Bubbles({ level }) {
  const ref = useRef()
  const items = useMemo(() => {
    const rnd = random(11)
    return Array.from({ length: 46 }, () => ({ x: (rnd() - 0.5) * 9, y: rnd() * 9, z: -4 + rnd() * 5.5, r: 0.025 + rnd() ** 3 * 0.1, v: 0.5 + rnd() * 0.7 }))
  }, [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    items.forEach((b, i) => {
      const y = level.current - 4.5 + ((((b.y + t * b.v - level.current) % 9) + 9) % 9)
      helper.position.set(b.x + Math.sin(t * 1.5 + i) * 0.08, y, b.z)
      helper.scale.setScalar(b.r)
      helper.updateMatrix()
      ref.current.setMatrixAt(i, helper.matrix)
    })
    ref.current.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, items.length]} frustumCulled={false}>
      <sphereGeometry args={[1, 10, 8]} />
      <meshBasicMaterial color="#e6fbff" transparent opacity={0.5} depthWrite={false} />
    </instancedMesh>
  )
}

function Weeds({ bottom }) {
  const ref = useRef()
  const items = useMemo(() => {
    const rnd = random(5)
    return Array.from({ length: 34 }, () => {
      const side = rnd() < 0.5 ? -1 : 1
      return { x: side * (0.9 + rnd() * 3.4), z: -0.6 - rnd() * 3.2, h: 0.5 + rnd() * 1.1, turn: rnd() * 6, tint: rnd() }
    })
  }, [])
  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(0.17, 1, 1, 7).translate(0, 0.5, 0)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (1 - p.getY(i) ** 3 * 0.85) + Math.sin(p.getY(i) * 6) * 0.07, p.getY(i), 0)
    g.computeVertexNormals()
    return g
  }, [])
  useLayoutEffect(() => {
    items.forEach((w, i) => ref.current.setColorAt(i, now.set(w.tint > 0.75 ? '#ff7a8a' : w.tint > 0.4 ? '#46bf85' : '#2f9e6e')))
    ref.current.instanceColor.needsUpdate = true
  }, [items])
  useEffect(() => () => geometry.dispose(), [geometry])
  useFrame(({ clock }) => {
    items.forEach((w, i) => {
      helper.position.set(w.x, -bottom - 0.75, w.z)
      helper.rotation.set(0, w.turn * 0.15, Math.sin(clock.elapsedTime * 0.9 + w.turn) * 0.14)
      helper.scale.set(1, w.h, 1)
      helper.updateMatrix()
      ref.current.setMatrixAt(i, helper.matrix)
    })
    helper.rotation.set(0, 0, 0)
    ref.current.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={ref} args={[geometry, undefined, items.length]} frustumCulled={false}>
      <meshStandardMaterial roughness={0.8} side={THREE.DoubleSide} />
    </instancedMesh>
  )
}

function Coral({ x, y, z, color, size = 1 }) {
  const arms = [
    [0, 0, 0.6],
    [0.5, 0.12, 0.42],
    [-0.45, 0.1, 0.46],
    [0.9, 0.2, 0.28],
    [-0.85, 0.22, 0.3],
  ]
  return (
    <group position={[x, y, z]} scale={size}>
      {arms.map(([lean, up, long], i) => (
        <mesh key={i} position={[Math.sin(lean) * (up + long / 2), up + (Math.cos(lean) * long) / 2, i % 2 ? 0.07 : -0.05]} rotation-z={-lean}>
          <capsuleGeometry args={[0.065, long, 4, 9]} />
          <meshStandardMaterial color={color} roughness={0.8} />
        </mesh>
      ))}
    </group>
  )
}

// The chest opens when Pip reaches the seabed.
function Chest({ level, bottom }) {
  const lid = useRef()
  const gold = useRef()
  useFrame((_, dt) => {
    const open = level.current < -bottom + 0.6
    lid.current.rotation.x = damp(lid.current.rotation.x, open ? -1.25 : -0.12, 3, Math.min(dt, 0.1))
    gold.current.intensity = damp(gold.current.intensity, open ? 9 : 0, 3, Math.min(dt, 0.1))
  })
  return (
    <group position={[0.95, -bottom - 0.72, -0.55]} rotation-y={-0.35}>
      <Box color="#a8642e" size={[1.05, 0.5, 0.66]} position={[0, 0.25, 0]} />
      <mesh position={[0, 0.49, 0]} scale={[0.46, 0.13, 0.27]}>
        <sphereGeometry args={[1, 18, 10]} />
        <meshStandardMaterial color="#ffcf3d" emissive="#c98a10" emissiveIntensity={0.5} roughness={0.35} />
      </mesh>
      {[-0.36, 0.36].map((x) => (
        <Box key={x} color="#f2b632" size={[0.1, 0.52, 0.69]} position={[x, 0.25, 0]} />
      ))}
      <Box color="#f2b632" size={[0.16, 0.2, 0.05]} position={[0, 0.4, 0.34]} />
      <group ref={lid} position={[0, 0.5, -0.33]} rotation-x={-0.12}>
        <mesh position={[0, 0, 0.33]} rotation-z={Math.PI / 2} castShadow>
          <cylinderGeometry args={[0.33, 0.33, 1.05, 20, 1, false, 0, Math.PI]} />
          <meshStandardMaterial color="#8a4f22" side={THREE.DoubleSide} />
        </mesh>
      </group>
      <pointLight ref={gold} position={[0, 0.8, 0.3]} color="#ffd86b" intensity={0} distance={4} />
    </group>
  )
}

// The ship that went down, on a shelf of rock behind the way down.
function SunkenShip({ y }) {
  return (
    <group position={[0.4, y - 0.5, -5.2]}>
      <Model name="rock_single_A" position={[-0.5, -2.1, -0.4]} rotation-y={0.6} scale={9} />
      <Model name="rock_single_C" position={[1.9, -1.9, 0]} rotation-y={2.1} scale={7} />
      <Model name="wreck" position={[0, -0.2, 0.2]} rotation={[0.08, 0.5, 0.14]} scale={1.5} />
      <mesh position={[-1.1, -0.42, 1.5]} scale={[0.42, 0.16, 0.3]}>
        <sphereGeometry args={[1, 18, 10]} />
        <meshStandardMaterial color="#ffcf3d" emissive="#c98a10" emissiveIntensity={0.6} roughness={0.35} />
      </mesh>
      <pointLight position={[-1.4, 0.9, 3.4]} color="#ffe2a0" intensity={5} distance={7} />
    </group>
  )
}

// A shell as big as Pip, open, with a pearl that glows.
function Pearl({ y }) {
  const pearl = useRef()
  useFrame(({ clock }) => {
    pearl.current.material.emissiveIntensity = 0.5 + Math.sin(clock.elapsedTime * 1.8) * 0.2
  })
  const half = (tilt) => (
    <mesh rotation-x={tilt} scale={[0.78, 0.26, 0.66]}>
      <sphereGeometry args={[1, 24, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
      <meshStandardMaterial color="#ff9ec4" roughness={0.5} side={THREE.DoubleSide} />
    </mesh>
  )
  return (
    <group position={[-1.35, y - 0.55, -1.5]} rotation-y={0.35}>
      <Model name="rock_single_A" position={[-0.7, -1.35, -0.7]} rotation-y={1.4} scale={5.5} />
      {half(0)}
      <group position={[0, 0.06, -0.5]} rotation-x={-1.15}>
        <group position-z={0}>{half(Math.PI)}</group>
      </group>
      <mesh ref={pearl} position={[0, 0.12, 0.02]}>
        <sphereGeometry args={[0.27, 24, 18]} />
        <meshStandardMaterial color="#fff6ff" emissive="#c9e8ff" roughness={0.15} />
      </mesh>
      <pointLight position={[0, 0.8, 0.7]} color="#d6ecff" intensity={3} distance={5} />
    </group>
  )
}

// Small lights that hang in the water of the deep sea.
function Glow({ from, to }) {
  const ref = useRef()
  const items = useMemo(() => {
    const rnd = random(23)
    return Array.from({ length: 90 }, () => ({ x: (rnd() - 0.5) * 10, y: from + rnd() * (to - from), z: -4.5 + rnd() * 4.5, r: 0.02 + rnd() ** 2 * 0.045, phase: rnd() * 6 }))
  }, [from, to])
  useLayoutEffect(() => {
    items.forEach((p, i) => ref.current.setColorAt(i, now.set(['#7ff6ff', '#9dffb8', '#d9a6ff'][i % 3])))
    ref.current.instanceColor.needsUpdate = true
  }, [items])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    items.forEach((p, i) => {
      helper.position.set(p.x + Math.sin(t * 0.3 + p.phase) * 0.3, p.y + Math.sin(t * 0.5 + p.phase) * 0.25, p.z)
      helper.scale.setScalar(p.r * (0.7 + 0.5 * Math.sin(t * 1.6 + p.phase * 3)))
      helper.updateMatrix()
      ref.current.setMatrixAt(i, helper.matrix)
    })
    ref.current.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, items.length]} frustumCulled={false}>
      <sphereGeometry args={[1, 8, 6]} />
      <meshBasicMaterial toneMapped={false} fog={false} />
    </instancedMesh>
  )
}

const LEDGES = Array.from({ length: 26 }, (_, i) => {
  const rnd = random(40 + i)
  const side = i % 2 ? 1 : -1
  return { y: -0.4 - i * 1.22, side, x: side * (3.1 + rnd() * 0.7), z: -2.4 - rnd() * 1.4, size: 4.2 + rnd() * 2.4, turn: rnd() * 6, coral: ['#ff7a8a', '#ffb347', '#c7a0ff', '#ff9ec4'][i % 4] }
})

// A beam of sunlight: bright in the middle and at the top, gone at the edges.
function beam() {
  const [w, h] = [32, 64]
  const data = new Uint8Array(w * h * 4)
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) data.set([255, 255, 255, 255 * Math.sin((Math.PI * (i + 0.5)) / w) ** 2 * (j / h) ** 1.4], (j * w + i) * 4)
  const t = new THREE.DataTexture(data, w, h)
  t.magFilter = t.minFilter = THREE.LinearFilter
  t.needsUpdate = true
  return t
}

// Lets the graphics card get everything under water ready in the background. It has to look like the dive for
// that: with its fog and lights (they count although the sea is not shown), drawn into a picture of the film.
let canvas = null
function prepare(gl, set, camera, things) {
  canvas ??= new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType })
  const [fog, to] = [set.fog, gl.getRenderTarget()]
  set.fog = new THREE.Fog(SHALLOW.clone(), 9, 21)
  gl.setRenderTarget(canvas)
  gl.compileAsync(things, camera, set).catch(() => {}) // then it is made ready when it is first seen, as ever
  gl.setRenderTarget(to)
  set.fog = fog
}

// The sea below the pier: posts and sunlight at the top, a chest on the sand at the bottom. `place` is the level
// of the pier: it decides how deep the sea is and what lies on the way.
// It is made and prepared (see prepare) while the explorer is still on the island, and waits there unseen:
// a first picture with a dozen new materials would stop the game just when Pip jumps in.
export function Undersea({ scene, stage, moment, shown, place }) {
  const bottom = DEEP.bottom[place]
  const [wreck, pearl] = ['wreck', 'pearl'].map((id) => DIVES[place].finds.find((f) => f.id === id)).map((f) => f && diveLevel(f.at, place))
  const deepest = pearl ? ABYSS : DARK
  const pip = useRef()
  const rays = useRef()
  const level = useRef(0)
  const set = useThree((s) => s.scene)
  const gl = useThree((s) => s.gl)
  const camera = useThree((s) => s.camera)
  const all = useRef()
  const light = useMemo(beam, [])
  useEffect(() => {
    if (!shown) prepare(gl, set, camera, all.current)
  }, [gl, set, camera, place])
  useEffect(() => () => light.dispose(), [light])
  // Before the next picture: one single picture of the island in this fog would have all its materials made anew.
  useLayoutEffect(() => {
    if (!shown) return
    level.current = 0
    const sky = set.background
    set.background = SHALLOW.clone()
    set.fog = new THREE.Fog(SHALLOW.clone(), 9, 21)
    return () => {
      set.background = sky
      set.fog = null
    }
  }, [shown, set])
  useFrame(({ clock }, dt) => {
    if (!shown) return
    const t = clock.elapsedTime
    level.current = damp(level.current, diveLevel(scene.current.depth, place), 2.4, Math.min(dt, 0.1))
    scene.current.level = level.current
    const y = level.current
    pip.current.position.set(Math.sin(t * 0.7) * 0.12, y + Math.sin(t * 1.3) * 0.07, 0)
    pip.current.rotation.z = Math.sin(t * 0.8) * 0.08
    if (set.fog) {
      now.copy(SHALLOW).lerp(deepest, Math.min(1, -y / bottom))
      set.background.copy(now)
      set.fog.color.copy(now)
    }
    rays.current.children.forEach((r, i) => (r.material.opacity = 0.34 + 0.14 * Math.sin(t * 0.6 + i * 1.7)))
  })
  return (
    <group position-y={DEEP.y} visible={shown}>
    <group ref={all}>
      <group ref={pip}>
        <Pip3D stage={stage} position={[0, -0.36, 0]} moment={moment} size={0.85} />
        <mesh>
          <sphereGeometry args={[0.66, 28, 20]} />
          <meshStandardMaterial color="#c9f4ff" transparent opacity={0.27} roughness={0.05} metalness={0.1} depthWrite={false} />
        </mesh>
        <mesh position={[-0.27, 0.36, 0.44]} rotation-z={0.6} scale={[0.13, 0.065, 0.03]}>
          <sphereGeometry args={[1, 12, 8]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.8} />
        </mesh>
      </group>
      <group ref={rays}>
        {[-4.2, -2.4, -0.7, 1.1, 2.6, 4.4].map((x, i) => (
          <mesh key={x} position={[x, -1.4, -1.8 - (i % 3) * 0.7]} rotation-z={-0.22}>
            <planeGeometry args={[1 + (i % 2) * 0.7, 10]} />
            <meshBasicMaterial map={light} color="#e8fdff" transparent opacity={0.34} depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
          </mesh>
        ))}
      </group>
      <mesh position={[0, 3.2, -6]} rotation-x={Math.PI / 2}>
        <planeGeometry args={[60, 26]} />
        <meshBasicMaterial color="#c4f6fc" />
      </mesh>
      {[-1.75, 1.75].map((x) => (
        <Box key={x} color="#94623a" size={[0.26, 5, 0.26]} position={[x, 1.4, -2]} />
      ))}
      {Array.from({ length: 9 }, (_, i) => (
        <Box key={i} color={i % 2 ? '#c98f55' : '#d79e63'} size={[0.46, 0.1, 3]} position={[(i - 4) * 0.5, 2.9, -2]} />
      ))}
      {LEDGES.filter((l) => l.y > -bottom - 0.2).map((l, i) => (
        <group key={i}>
          <Model name={i % 3 ? 'rock_single_A' : 'rock_single_C'} position={[l.x, l.y, l.z]} rotation-y={l.turn} scale={l.size} />
          <Coral x={l.x - l.side * 0.55} y={l.y + 0.25} z={l.z + 0.75} color={l.coral} size={0.8} />
        </group>
      ))}
      {[...FISH, ...FISH.map(([a, b, y, ...rest]) => [a, b, y - 15.4, ...rest])].filter((f) => f[2] > -bottom).map(([body, fin, y, z, speed, size], i) => (
        <Fish key={i} {...{ body, fin, y, z, speed, size }} phase={i * 3.7} />
      ))}
      <Jelly x={-1.9} y={-7.4} z={-1.8} color="#c58bff" phase={0} />
      <Jelly x={2} y={-10.6} z={-2.2} color="#ff9ed2" phase={2} />
      {wreck && <SunkenShip y={wreck} />}
      {pearl && (
        <>
          <Pearl y={pearl} />
          <Glow from={-bottom - 0.5} to={pearl + 2.5} />
          <Jelly x={2.1} y={pearl - 2.2} z={-1.9} color="#7ff6ff" phase={1} />
          <Jelly x={-2.2} y={pearl - 5.5} z={-2.2} color="#9dffb8" phase={3} />
          <Jelly x={1.6} y={pearl - 8.4} z={-2.6} color="#d9a6ff" phase={5} />
        </>
      )}
      <Bubbles level={level} />
      <mesh position={[0, -bottom - 0.75, -3]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[44, 22]} />
        <meshStandardMaterial color="#e2c88f" roughness={1} />
      </mesh>
      <Weeds bottom={bottom} />
      <Coral x={-1.55} y={-bottom - 0.75} z={-0.6} color="#ff7a8a" size={1.25} />
      <Coral x={2.3} y={-bottom - 0.75} z={-1.3} color="#ffb347" size={1.5} />
      <Chest level={level} bottom={bottom} />
    </group>
    </group>
  )
}
