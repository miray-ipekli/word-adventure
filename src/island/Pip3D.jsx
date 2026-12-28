// Pip in 3D, in the four stages of the game: egg, chick, young parrot, captain with the hat.
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

const Ball = ({ color, at, size, ...props }) => (
  <mesh position={at} scale={size} castShadow {...props}>
    <sphereGeometry args={[1, 18, 14]} />
    <meshStandardMaterial color={color} roughness={0.75} />
  </mesh>
)

const Eyes = ({ y, z, apart = 0.085 }) =>
  [-1, 1].map((s) => (
    <group key={s} position={[0, y, z]}>
      <Ball color="#ffffff" at={[s * apart, 0, 0]} size={[0.065, 0.07, 0.05]} />
      <Ball color="#1f2a44" at={[s * (apart - 0.005), 0, 0.042]} size={[0.032, 0.038, 0.02]} />
      <Ball color="#ff9db0" at={[s * (apart + 0.05), -0.065, -0.005]} size={[0.034, 0.024, 0.02]} />
    </group>
  ))

const Beak = ({ y, z }) => (
  <mesh position={[0, y, z]} rotation-x={1.9} castShadow>
    <coneGeometry args={[0.055, 0.13, 10]} />
    <meshStandardMaterial color="#ff9f2e" />
  </mesh>
)

const SPOTS = [
  ['#7bd389', -0.1, 0.36, 0.16, 0.035],
  ['#5cc4ff', 0.09, 0.2, 0.17, 0.045],
  ['#ff8fa3', 0.06, 0.45, 0.13, 0.025],
  ['#ffc23d', -0.08, 0.15, 0.165, 0.025],
  ['#5cc4ff', -0.18, 0.27, 0.05, 0.035],
  ['#7bd389', 0.17, 0.35, 0.05, 0.03],
]

function Egg() {
  return (
    <>
      <Ball color="#fff4da" at={[0, 0.29, 0]} size={[0.21, 0.29, 0.21]} />
      {SPOTS.map(([color, x, y, z, r], i) => (
        <Ball key={i} color={color} at={[x, y, z]} size={r} />
      ))}
    </>
  )
}

// The half of the shell the chick still sits in, with a jagged edge.
function Shell() {
  const geometry = useMemo(() => {
    const g = new THREE.SphereGeometry(0.235, 24, 8, 0, Math.PI * 2, Math.PI * 0.52, Math.PI * 0.48)
    const p = g.attributes.position
    for (let i = 0; i <= 24; i++) p.setY(i, p.getY(i) + (i % 2 ? 0.05 : -0.02))
    g.computeVertexNormals()
    return g
  }, [])
  useEffect(() => () => geometry.dispose(), [geometry])
  return (
    <mesh geometry={geometry} position={[0, 0.22, 0]} castShadow>
      <meshStandardMaterial color="#fff4da" roughness={0.8} side={THREE.DoubleSide} />
    </mesh>
  )
}

function Chick({ left, right }) {
  return (
    <>
      <Shell />
      <Ball color="#5fd06f" at={[0, 0.31, 0]} size={[0.205, 0.21, 0.195]} />
      <Ball color="#ffe27a" at={[0, 0.25, 0.06]} size={[0.14, 0.13, 0.145]} />
      <Eyes y={0.38} z={0.15} apart={0.08} />
      <Beak y={0.32} z={0.215} />
      {[-0.04, 0, 0.04].map((x, i) => (
        <Ball key={x} color="#ff6b5b" at={[x, 0.53 + (i === 1 ? 0.03 : 0), 0]} size={[0.025, 0.06, 0.025]} rotation-z={-x * 9} />
      ))}
      <group ref={left} position={[-0.17, 0.36, 0]}>
        <Ball color="#2f8fe0" at={[-0.03, -0.05, 0]} size={[0.035, 0.085, 0.06]} />
      </group>
      <group ref={right} position={[0.17, 0.36, 0]}>
        <Ball color="#2f8fe0" at={[0.03, -0.05, 0]} size={[0.035, 0.085, 0.06]} />
      </group>
    </>
  )
}

function Grown({ captain, left, right }) {
  return (
    <group scale={captain ? 1 : 0.86}>
      <Ball color="#3fbf5f" at={[0, 0.3, 0]} size={[0.21, 0.25, 0.2]} />
      <Ball color="#ffe27a" at={[0, 0.27, 0.07]} size={[0.15, 0.19, 0.15]} />
      <Ball color="#3fbf5f" at={[0, 0.58, 0.01]} size={[0.185, 0.17, 0.175]} />
      <Eyes y={0.6} z={0.13} />
      <Beak y={0.545} z={0.21} />
      {[-1, 1].map((s) => (
        <Ball key={s} color="#ff9f2e" at={[s * 0.08, 0.05, 0.05]} size={[0.05, 0.03, 0.075]} />
      ))}
      <group ref={left} position={[-0.17, 0.4, 0]}>
        <Ball color="#2f8fe0" at={[-0.03, -0.1, 0]} size={[0.05, 0.16, 0.11]} />
      </group>
      <group ref={right} position={[0.17, 0.4, 0]}>
        <Ball color="#2f8fe0" at={[0.03, -0.1, 0]} size={[0.05, 0.16, 0.11]} />
      </group>
      <Ball color="#e8604c" at={[0, 0.16, -0.24]} size={[0.07, 0.035, 0.17]} rotation-x={0.5} />
      {captain ? (
        <group position={[0, 0.71, 0]} rotation-x={-0.08}>
          <Ball color="#1f2a44" at={[0, 0, 0]} size={[0.25, 0.035, 0.18]} />
          <Ball color="#1f2a44" at={[0, 0.045, 0]} size={[0.15, 0.1, 0.13]} />
          <Ball color="#ffc83c" at={[0, 0.055, 0.12]} size={[0.035, 0.035, 0.02]} />
        </group>
      ) : (
        <>
          <Ball color="#ff5a4e" at={[0, 0.77, 0.02]} size={[0.035, 0.1, 0.04]} rotation-x={-0.35} />
          <Ball color="#ffa43a" at={[0.05, 0.75, -0.02]} size={[0.03, 0.085, 0.035]} rotation-z={-0.5} />
          <Ball color="#ffa43a" at={[-0.05, 0.75, -0.02]} size={[0.03, 0.085, 0.035]} rotation-z={0.5} />
        </>
      )}
    </group>
  )
}

const GROW = 1.3 // seconds the sparkles fly when Pip reaches a new stage

function Sparkles({ since }) {
  const ref = useRef()
  useFrame(() => {
    const t = (performance.now() - since.current) / 1000 / GROW
    ref.current.visible = t < 1
    if (t >= 1) return
    ref.current.children.forEach((s, i) => {
      const a = (i / ref.current.children.length) * Math.PI * 2
      const r = 0.25 + 0.7 * (1 - (1 - t) ** 2)
      s.position.set(Math.cos(a) * r, 0.4 + Math.sin(i * 2.4) * 0.3 + t * 0.5, Math.sin(a) * r)
      s.scale.setScalar(0.07 * (1 - t))
      s.rotation.y = t * 9
    })
  })
  return (
    <group ref={ref} visible={false}>
      {Array.from({ length: 12 }, (_, i) => (
        <mesh key={i}>
          <octahedronGeometry args={[1]} />
          <meshBasicMaterial color={i % 2 ? '#ffd447' : '#ffffff'} />
        </mesh>
      ))}
    </group>
  )
}

// Hops, flaps, and jumps when tapped. `moment` is what just happened: { mood, at }. `lean` tips Pip
// back, for a camera that looks from above.
export default function Pip3D({ stage = 'captain', position, turn = 0, lean = 0, size = 0.92, onTap, moment, children }) {
  const ref = useRef()
  const left = useRef()
  const right = useRef()
  const grown = useRef(-9999)
  const seen = useRef(stage)
  useEffect(() => {
    if (seen.current !== stage) grown.current = performance.now()
    seen.current = stage
  }, [stage])
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime
    const now = performance.now()
    const ago = now - moment.at
    const wild = ago < { cheer: 1900, happy: 900, hello: 900 }[moment.mood]
    const sad = moment.mood === 'oops' && ago < 1500
    const pip = ref.current
    pip.rotation.x = THREE.MathUtils.damp(pip.rotation.x, (sad ? 0.3 : 0) - lean, 9, Math.min(dt, 0.1))
    const hop = Math.abs(Math.sin(t * (wild ? 9 : 2.2)))
    pip.position.y = position[1] + hop * (wild ? 0.3 : sad ? 0 : stage === 'egg' ? 0 : 0.035)
    // an egg cannot flap: it rocks
    pip.rotation.z = stage === 'egg' ? Math.sin(t * (wild ? 14 : 2.4)) * (wild ? 0.22 : 0.07) : Math.sin(t * 1.5) * 0.05
    const flap = wild ? 0.9 + Math.sin(t * 30) * 0.7 : 0.12 + Math.sin(t * 2.2) * 0.06
    if (left.current) left.current.rotation.z = -flap
    if (right.current) right.current.rotation.z = flap
    const g = Math.min(1, (now - grown.current) / 700)
    pip.scale.setScalar(size * (1 + 0.45 * Math.sin(g * Math.PI) * (1 - g)))
  })
  return (
    <group
      ref={ref}
      position={position}
      rotation-order="YXZ"
      rotation-y={turn}
      onClick={(e) => {
        e.stopPropagation()
        onTap?.()
      }}
    >
      {stage === 'egg' && <Egg />}
      {stage === 'chick' && <Chick left={left} right={right} />}
      {(stage === 'young' || stage === 'captain') && <Grown captain={stage === 'captain'} left={left} right={right} />}
      <Sparkles since={grown} />
      {children}
    </group>
  )
}
