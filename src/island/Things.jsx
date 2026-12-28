import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useLoader } from '@react-three/fiber'
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { heightAt, PIER } from './terrain.js'

const ISLAND = `${import.meta.env.BASE_URL}models/island.glb`
const PEOPLE = `${import.meta.env.BASE_URL}models/people.glb`

const useModel = (name) => {
  const { scene } = useLoader(GLTFLoader, ISLAND)
  return scene.getObjectByName(name)
}

// The hills of the pack are mustard yellow on top; here they get the colour of the island's grass.
const greened = new Map()
function green(material) {
  if (!greened.has(material)) {
    const m = material.clone()
    m.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <map_fragment>',
        '#include <map_fragment>\n  if (diffuseColor.g > diffuseColor.b * 2.2 && diffuseColor.g > diffuseColor.r * 0.8) diffuseColor.rgb = vec3(0.27, 0.62, 0.12);',
      )
    }
    greened.set(material, m)
  }
  return greened.get(material)
}

// One model from the pack.
export function Model({ name, grassy = false, ...props }) {
  const source = useModel(name)
  const object = useMemo(() => {
    const copy = source.clone()
    copy.traverse((o) => {
      if (!o.isMesh) return
      o.castShadow = o.receiveShadow = true
      if (grassy) o.material = green(o.material)
    })
    return copy
  }, [source, grassy])
  return (
    <group {...props}>
      <primitive object={object} />
    </group>
  )
}

const dummy = new THREE.Object3D()

// Many copies of one shape, drawn in a single step.
export function Copies({ geometry, material, items, tint }) {
  const ref = useRef()
  useLayoutEffect(() => {
    items.forEach((it, i) => {
      dummy.position.set(it.x, it.y ?? heightAt(it.x, it.z), it.z)
      dummy.rotation.set(0, it.turn ?? 0, 0)
      dummy.scale.setScalar(it.scale ?? 1)
      dummy.updateMatrix()
      ref.current.setMatrixAt(i, dummy.matrix)
      if (tint) ref.current.setColorAt(i, tint(it))
    })
    ref.current.instanceMatrix.needsUpdate = true
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true
    ref.current.computeBoundingSphere()
  }, [items, tint])
  if (!items.length) return null
  return <instancedMesh ref={ref} args={[geometry, material, items.length]} castShadow receiveShadow />
}

export function ModelCopies({ name, items }) {
  const source = useModel(name)
  const mesh = useMemo(() => {
    let found
    source.traverse((o) => (found ??= o.isMesh ? o : undefined))
    return found
  }, [source])
  return <Copies geometry={mesh.geometry} material={mesh.material} items={items} />
}

const paint = (geometry, hex) => {
  const g = geometry.index ? geometry.toNonIndexed() : geometry
  const c = new THREE.Color(hex)
  const colors = new Float32Array(g.attributes.position.count * 3)
  for (let i = 0; i < colors.length; i += 3) colors.set([c.r, c.g, c.b], i)
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  g.deleteAttribute('uv')
  return g
}

// The packs have no palm, so this one is built here: a bent trunk, eight drooping leaves, coconuts.
function palmGeometry() {
  const parts = []
  let x = 0
  for (let i = 0; i < 6; i++) {
    const bend = i * 0.055
    const g = new THREE.CylinderGeometry(0.066 - i * 0.004, 0.088 - i * 0.004, 0.3, 7).rotateZ(-bend)
    parts.push(paint(g.translate(x, 0.13 + i * 0.255, 0), i % 2 ? 0xb98252 : 0xa8713f))
    x += Math.sin(bend) * 0.3
  }
  const top = [x + 0.03, 1.6, 0]
  for (let i = 0; i < 8; i++) {
    const long = i % 2 ? 0.78 : 0.92
    const leaf = new THREE.PlaneGeometry(long, 0.3, 6, 2).rotateX(-Math.PI / 2).translate(long / 2, 0, 0)
    const p = leaf.attributes.position
    for (let k = 0; k < p.count; k++) {
      const t = p.getX(k) / long
      const side = p.getZ(k) * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.88)) * 1.15
      p.setXYZ(k, t * long * 0.95, 0.24 * Math.sin(t * 2.3) - 0.62 * t * t - Math.abs(side) * 0.55, side)
    }
    parts.push(paint(leaf.rotateY((i * Math.PI) / 4 + 0.2).translate(...top), i % 2 ? 0x4fae4a : 0x67c453))
  }
  for (const a of [0.4, 2.4, 4.6]) parts.push(paint(new THREE.IcosahedronGeometry(0.075, 1).translate(top[0] + Math.cos(a) * 0.1, top[1] - 0.07, Math.sin(a) * 0.1), 0x7a4a26))
  parts.forEach((g) => g.computeVertexNormals())
  return mergeGeometries(parts)
}

function flowerGeometry() {
  const parts = [paint(new THREE.CylinderGeometry(0.008, 0.008, 0.12, 4).translate(0, 0.06, 0), 0x5aa845)]
  for (let i = 0; i < 5; i++) parts.push(paint(new THREE.IcosahedronGeometry(0.032, 0).translate(Math.cos(i * 1.257) * 0.042, 0.13, Math.sin(i * 1.257) * 0.042), 0xffffff))
  parts.push(paint(new THREE.IcosahedronGeometry(0.027, 0).translate(0, 0.145, 0), 0xffd23f))
  parts.forEach((g) => g.computeVertexNormals())
  return mergeGeometries(parts)
}

const PETALS = [0xff8fb1, 0xffffff, 0xffb347, 0xc7a0ff, 0xff7a6b].map((h) => new THREE.Color(h))
const petal = (it) => PETALS[Math.floor(it.tint * PETALS.length)]

export function Plants({ palms, flowers }) {
  const { palm, flower, material } = useMemo(
    () => ({
      palm: palmGeometry(),
      flower: flowerGeometry(),
      material: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }),
    }),
    [],
  )
  useEffect(() => () => [palm, flower, material].forEach((x) => x.dispose()), [palm, flower, material])
  return (
    <>
      <Copies geometry={palm} material={material} items={palms} />
      <Copies geometry={flower} material={material} items={flowers} tint={petal} />
    </>
  )
}

const Box = ({ color, size, ...props }) => (
  <mesh castShadow receiveShadow {...props}>
    <boxGeometry args={size} />
    <meshStandardMaterial color={color} roughness={0.9} />
  </mesh>
)

export function Bench({ x, z, turn }) {
  return (
    <group position={[x, heightAt(x, z), z]} rotation-y={turn}>
      <Box color="#c98f55" size={[0.72, 0.05, 0.24]} position={[0, 0.2, 0]} />
      <Box color="#d79e63" size={[0.72, 0.17, 0.04]} position={[0, 0.38, -0.13]} rotation-x={-0.15} />
      {[-0.28, 0.28].map((s) => (
        <Box key={s} color="#4d5a6b" size={[0.05, 0.2, 0.22]} position={[s, 0.1, 0]} />
      ))}
    </group>
  )
}

export function Pier() {
  const boat = useRef()
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    boat.current.position.y = 0.02 + Math.sin(t * 1.3) * 0.035
    boat.current.rotation.z = Math.sin(t * 1.1) * 0.05
    boat.current.rotation.x = Math.sin(t * 0.8) * 0.03
  })
  const hull = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(-0.75, 0.32)
    s.quadraticCurveTo(-0.6, -0.12, -0.1, -0.14)
    s.lineTo(0.4, -0.12)
    s.quadraticCurveTo(0.85, 0, 1, 0.42)
    s.quadraticCurveTo(0.2, 0.2, -0.75, 0.32)
    return new THREE.ExtrudeGeometry(s, { depth: 0.46, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.08, bevelSegments: 2 }).translate(0, 0, -0.23)
  }, [])
  const sail = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(0, 0)
    s.quadraticCurveTo(0.55, 0.25, 0.72, 0.02)
    s.quadraticCurveTo(0.35, 0.8, 0, 1.15)
    return new THREE.ShapeGeometry(s, 10)
  }, [])
  return (
    <group position={[PIER.x, 0, PIER.z]} rotation-y={PIER.turn}>
      {Array.from({ length: 9 }, (_, i) => (
        <Box key={i} color={i % 2 ? '#c98f55' : '#d79e63'} size={[0.92, 0.07, 0.25]} position={[0, 0.36, i * 0.28 - 0.3]} rotation-y={i % 3 ? 0.012 : -0.03} />
      ))}
      {[0.5, 1.9].flatMap((z) => [-0.42, 0.42].map((x) => <Box key={`${x}${z}`} color="#94623a" size={[0.1, 1.2, 0.1]} position={[x, 0, z]} />))}
      <group ref={boat} position={[1.25, 0, 1.5]} rotation-y={-1.3}>
        <mesh geometry={hull} castShadow receiveShadow>
          <meshStandardMaterial color="#e8604c" roughness={0.7} />
        </mesh>
        <Box color="#f7e4c0" size={[1.15, 0.05, 0.42]} position={[0.02, 0.24, 0]} />
        <Box color="#8a5a34" size={[0.05, 1.35, 0.05]} position={[0.12, 0.85, 0]} />
        <mesh geometry={sail} position={[0.15, 0.4, 0]} castShadow>
          <meshStandardMaterial color="#fffaf0" side={THREE.DoubleSide} />
        </mesh>
      </group>
    </group>
  )
}

// A person who strolls along `route` (points on the paths), and stops at every point.
export function Walker({ name, route, speed = 0.5, start = 0 }) {
  const { scene, animations } = useLoader(GLTFLoader, PEOPLE)
  const ref = useRef()
  const model = useMemo(() => {
    const copy = cloneSkinned(scene.getObjectByName(name))
    copy.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true
        o.frustumCulled = false
      }
    })
    return copy
  }, [scene, name])
  const state = useMemo(() => {
    const mixer = new THREE.AnimationMixer(model)
    const clip = (move) => {
      const c = animations.find((a) => a.name === `${name}:${move}`)
      return mixer.clipAction(c)
    }
    return { mixer, walk: clip('Walking_A'), idle: clip('Idle'), leg: start, t: 0, wait: 1 + start }
  }, [model, animations, name, start])
  useEffect(() => {
    state.idle.play()
    state.walk.play().setEffectiveWeight(0)
    return () => state.mixer.stopAllAction()
  }, [state])
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1)
    const from = route[state.leg % route.length]
    const to = route[(state.leg + 1) % route.length]
    const length = Math.hypot(to[0] - from[0], to[1] - from[1])
    if (state.wait > 0) state.wait -= dt
    else {
      state.t += (speed * dt) / length
      if (state.t >= 1) {
        state.t = 0
        state.leg += 1
        state.wait = 2.5
      }
    }
    const walking = state.wait <= 0
    const weight = THREE.MathUtils.damp(state.walk.getEffectiveWeight(), walking ? 1 : 0, 8, dt)
    state.walk.setEffectiveWeight(weight)
    state.idle.setEffectiveWeight(1 - weight)
    const a = route[state.leg % route.length]
    const b = route[(state.leg + 1) % route.length]
    const x = a[0] + (b[0] - a[0]) * state.t
    const z = a[1] + (b[1] - a[1]) * state.t
    ref.current.position.set(x, heightAt(x, z), z)
    if (walking) {
      const want = Math.atan2(b[0] - a[0], b[1] - a[1])
      const turn = ref.current.rotation.y
      ref.current.rotation.y += Math.atan2(Math.sin(want - turn), Math.cos(want - turn)) * Math.min(1, dt * 6)
    }
    state.mixer.update(dt)
  })
  return (
    <group ref={ref} scale={0.31}>
      <primitive object={model} />
    </group>
  )
}

// The person of a building during a lesson: stands at the door, nods along, and cheers for a right answer.
export function Resident({ name, at, turn, moment }) {
  const { scene, animations } = useLoader(GLTFLoader, PEOPLE)
  const ref = useRef()
  const state = useMemo(() => {
    const model = cloneSkinned(scene.getObjectByName(name))
    model.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true
        o.frustumCulled = false
      }
    })
    const mixer = new THREE.AnimationMixer(model)
    const clip = (move) => mixer.clipAction(animations.find((a) => a.name === `${name}:${move}`))
    return { model, mixer, idle: clip('Idle'), cheer: clip('Cheer') }
  }, [scene, animations, name])
  useEffect(() => {
    state.idle.play()
    return () => state.mixer.stopAllAction()
  }, [state])
  useEffect(() => {
    if (!['happy', 'cheer', 'hello'].includes(moment.mood)) return
    state.cheering = performance.now() + (moment.mood === 'cheer' ? 2200 : 1200)
    state.cheer.reset().play()
  }, [state, moment.n])
  useFrame((_, dt) => {
    const weight = THREE.MathUtils.damp(state.weight ?? 0, performance.now() < (state.cheering ?? 0) ? 1 : 0, 12, dt)
    state.weight = weight
    state.cheer.setEffectiveWeight(weight)
    state.idle.setEffectiveWeight(1 - weight)
    state.mixer.update(Math.min(dt, 0.1))
    const sad = moment.mood === 'oops' && performance.now() - moment.at < 1500
    ref.current.rotation.x = THREE.MathUtils.damp(ref.current.rotation.x, sad ? 0.16 : 0, 8, dt)
  })
  return (
    <group position={[at.x, heightAt(at.x, at.z), at.z]} rotation-y={turn + 0.2}>
      <group ref={ref} scale={0.4}>
        <primitive object={state.model} />
      </group>
    </group>
  )
}

const Ball = ({ color, at, size, ...props }) => (
  <mesh position={at} scale={size} castShadow {...props}>
    <sphereGeometry args={[1, 18, 14]} />
    <meshStandardMaterial color={color} roughness={0.75} />
  </mesh>
)

// Pip in 3D: the green parrot with the captain's hat. Hops, flaps, and jumps when tapped.
// `moment` is what just happened: { mood, at }.
export function Pip3D({ position, turn = 0, onTap, moment, children }) {
  const ref = useRef()
  const left = useRef()
  const right = useRef()
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const ago = performance.now() - moment.at
    const wild = ago < { cheer: 1900, happy: 900, hello: 900 }[moment.mood]
    const sad = moment.mood === 'oops' && ago < 1500
    ref.current.rotation.x = THREE.MathUtils.damp(ref.current.rotation.x, sad ? 0.3 : 0, 9, 0.016)
    const hop = Math.abs(Math.sin(t * (wild ? 9 : 2.2)))
    ref.current.position.y = position[1] + hop * (wild ? 0.3 : sad ? 0 : 0.035)
    ref.current.rotation.z = Math.sin(t * 1.5) * 0.05
    const flap = wild ? 0.9 + Math.sin(t * 30) * 0.7 : 0.12 + Math.sin(t * 2.2) * 0.06
    left.current.rotation.z = -flap
    right.current.rotation.z = flap
  })
  return (
    <group
      ref={ref}
      position={position}
      rotation-y={turn}
      scale={0.92}
      onClick={(e) => {
        e.stopPropagation()
        onTap()
      }}
    >
      <Ball color="#3fbf5f" at={[0, 0.3, 0]} size={[0.21, 0.25, 0.2]} />
      <Ball color="#ffe27a" at={[0, 0.27, 0.07]} size={[0.15, 0.19, 0.15]} />
      <Ball color="#3fbf5f" at={[0, 0.58, 0.01]} size={[0.185, 0.17, 0.175]} />
      {[-1, 1].map((s) => (
        <group key={s}>
          <Ball color="#ffffff" at={[s * 0.085, 0.6, 0.13]} size={[0.065, 0.07, 0.05]} />
          <Ball color="#1f2a44" at={[s * 0.08, 0.6, 0.172]} size={[0.032, 0.038, 0.02]} />
          <Ball color="#ff9db0" at={[s * 0.135, 0.535, 0.125]} size={[0.034, 0.024, 0.02]} />
          <Ball color="#ff9f2e" at={[s * 0.08, 0.05, 0.05]} size={[0.05, 0.03, 0.075]} />
        </group>
      ))}
      <mesh position={[0, 0.545, 0.21]} rotation-x={1.9} castShadow>
        <coneGeometry args={[0.055, 0.13, 10]} />
        <meshStandardMaterial color="#ff9f2e" />
      </mesh>
      <group ref={left} position={[-0.17, 0.4, 0]}>
        <Ball color="#2f8fe0" at={[-0.03, -0.1, 0]} size={[0.05, 0.16, 0.11]} />
      </group>
      <group ref={right} position={[0.17, 0.4, 0]}>
        <Ball color="#2f8fe0" at={[0.03, -0.1, 0]} size={[0.05, 0.16, 0.11]} />
      </group>
      <Ball color="#e8604c" at={[0, 0.16, -0.24]} size={[0.07, 0.035, 0.17]} rotation-x={0.5} />
      <group position={[0, 0.71, 0]} rotation-x={-0.08}>
        <Ball color="#1f2a44" at={[0, 0, 0]} size={[0.25, 0.035, 0.18]} />
        <Ball color="#1f2a44" at={[0, 0.045, 0]} size={[0.15, 0.1, 0.13]} />
        <Ball color="#ffc83c" at={[0, 0.055, 0.12]} size={[0.035, 0.035, 0.02]} />
      </group>
      {children}
    </group>
  )
}

// Clouds drift around the island.
export function Clouds() {
  const ref = useRef()
  useFrame((_, dt) => {
    ref.current.rotation.y += Math.min(dt, 0.1) * 0.012
  })
  const items = [
    ['cloud_big', 15, 5.4, -8, 1.1],
    ['cloud_small', -14, 4.8, -9, 1],
    ['cloud_big', -17, 6, 6, 1],
    ['cloud_small', 14, 5, 10, 0.9],
    ['cloud_small', 1, 6.4, -17, 1.3],
  ]
  return (
    <group ref={ref}>
      {items.map(([name, x, y, z, s], i) => (
        <Model key={i} name={name} position={[x, y, z]} scale={s} rotation-y={i} />
      ))}
    </group>
  )
}

const ease = (t) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2

// A building on its plot. `step` 0 is an empty plot, 1-3 the building site, 4 the finished building;
// every new step pops up.
export function Building({ model, step, scale = 1.5, plot, onTap }) {
  const ref = useRef()
  const born = useRef(null)
  useLayoutEffect(() => {
    // the first drawing stands still, later steps pop
    born.current = born.current === null ? -9 : performance.now() / 1000
  }, [step])
  useFrame(() => {
    const t = Math.min(1, (performance.now() / 1000 - born.current) / 0.5)
    const k = t < 0 || born.current === -9 ? 1 : ease(t)
    ref.current.scale.set(scale * (2 - k), scale * k, scale * (2 - k))
  })
  const name = step === 4 ? model : [null, 'stage_A', 'stage_B', 'stage_C'][step]
  return (
    <group
      position={[plot.x, heightAt(plot.x, plot.z), plot.z]}
      rotation-y={plot.turn}
      onClick={(e) => {
        e.stopPropagation()
        onTap?.()
      }}
      onPointerOver={() => (document.body.style.cursor = 'pointer')}
      onPointerOut={() => (document.body.style.cursor = '')}
    >
      {step === 0 && (
        <>
          <mesh rotation-x={-Math.PI / 2} position-y={0.02} receiveShadow>
            <circleGeometry args={[1.05, 28]} />
            <meshStandardMaterial color="#e9c88c" roughness={1} />
          </mesh>
          <Model name="resource_lumber" position={[-0.45, 0.02, -0.25]} rotation-y={0.5} scale={1.2} />
          <Model name="resource_stone" position={[0.45, 0.02, -0.3]} scale={1.1} />
        </>
      )}
      <group ref={ref}>{name && <Model name={name} />}</group>
      {step > 0 && step < 4 && <Model name="scaffolding" scale={1.15} />}
    </group>
  )
}
