import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useLoader } from '@react-three/fiber'
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { bump } from './bumps.js'
import { uniforms as light } from './daylight.js'
import { Burst } from './Particles.jsx'
import { ROOF } from '../lib/village.js'
import { now } from './daylight.js'
import { beachSpot, heightAt, PIER, plotById, random } from './terrain.js'

const ISLAND = `${import.meta.env.BASE_URL}models/island.glb`
const OWN = `${import.meta.env.BASE_URL}models/own.glb` // made for this island, see scripts/blender-models.py
const PEOPLE = `${import.meta.env.BASE_URL}models/people.glb`

useLoader.preload(GLTFLoader, ISLAND)
useLoader.preload(GLTFLoader, OWN)
useLoader.preload(GLTFLoader, PEOPLE)

const useModel = (name) => {
  const [pack, own] = useLoader(GLTFLoader, [ISLAND, OWN])
  return own.scene.getObjectByName(name) ?? pack.scene.getObjectByName(name)
}

// Metal and lacquer: these reflect the sky, everything else is dull like wood and cloth.
const POLISH = { car_taxi: { roughness: 0.22, metalness: 0.15 }, firehydrant: { roughness: 0.3, metalness: 0.2 }, streetlight: { roughness: 0.38, metalness: 0.55 } }
// Windows and lamps that light up in the evening. The models are painted with one picture of 8 x 4 colours;
// these are the places of the glass in it.
const OLD = [[6, 1]]
const TOWER = [[3, 0], [6, 1]]
const GLASS = [[0, 3], [1, 3]]
const GLOW = { home_A: OLD, home_B: OLD, home_C: OLD, lumbermill: OLD, windmill: OLD, watermill: OLD, blacksmith: [[4, 3], [6, 1]], tower_A: TOWER, tower_B: TOWER, archeryrange: TOWER, castle: [[3, 0]], streetlight: [[3, 1]] }
for (const c of 'ACDEGH') GLOW[`city_${c}`] = GLASS
function glowing(material, name) {
  const cells = GLOW[name].map(([x, y]) => `cell == vec2(${x}.0, ${y}.0)`).join(' || ')
  const some = GLOW[name] === GLASS ? 'step(0.3, fract(sin(dot(floor(vSpot * vec3(5.0, 3.1, 5.0) + 0.5), vec3(12.99, 78.23, 37.7))) * 4375.85))' : '1.0' // not everybody is at home
  const power = name === 'streetlight' ? '6.0' : '1.55'
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uLamp = light.uLamp
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSpot;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot = position;')
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSpot;\nuniform float uLamp;').replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      vec2 cell = floor(vMapUv * vec2(8.0, 4.0));
      if (${cells}) totalEmissiveRadiance += vec3(1.0, 0.5, 0.13) * uLamp * ${power} * ${some};`,
    )
  }
  material.customProgramCacheKey = () => `glow-${name}`
  return material
}

const finished = new Map()
function finish(name, material) {
  if (!POLISH[name] && !GLOW[name]) return material
  const key = `${name}/${material.uuid}`
  if (!finished.has(key)) {
    const own = Object.assign(material.clone(), POLISH[name])
    finished.set(key, GLOW[name] ? glowing(own, name) : own)
  }
  return finished.get(key)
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
export function Model({ name, grassy = false, shadow = true, ...props }) {
  const source = useModel(name)
  const object = useMemo(() => {
    const copy = source.clone()
    copy.traverse((o) => {
      if (!o.isMesh) return
      o.castShadow = shadow
      o.receiveShadow = true
      o.material = grassy ? green(o.material) : finish(name, o.material)
    })
    return copy
  }, [source, name, grassy, shadow])
  return (
    <group {...props}>
      <primitive object={object} />
    </group>
  )
}

const dummy = new THREE.Object3D()

// Many copies of one shape, drawn in a single step.
export function Copies({ geometry, material, matrix, items, tint }) {
  const ref = useRef()
  useLayoutEffect(() => {
    if (!ref.current) return
    items.forEach((it, i) => {
      dummy.position.set(it.x, it.y ?? heightAt(it.x, it.z), it.z)
      dummy.rotation.set(0, it.turn ?? 0, 0)
      dummy.scale.setScalar(it.scale ?? 1)
      dummy.updateMatrix()
      ref.current.setMatrixAt(i, matrix ? partAt.multiplyMatrices(dummy.matrix, matrix) : dummy.matrix)
      if (tint) ref.current.setColorAt(i, tint(it))
    })
    ref.current.instanceMatrix.needsUpdate = true
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true
    ref.current.computeBoundingSphere()
  }, [items, tint, matrix])
  if (!items.length) return null
  return <instancedMesh ref={ref} args={[geometry, material, items.length]} castShadow receiveShadow />
}

// The same for a model, which may have several parts.
const partAt = new THREE.Matrix4()
export function ModelCopies({ name, items }) {
  const source = useModel(name)
  const parts = useMemo(() => {
    source.updateWorldMatrix(true, true)
    const back = source.matrixWorld.clone().invert()
    const list = []
    source.traverse((o) => o.isMesh && list.push({ geometry: o.geometry, material: finish(name, o.material), matrix: back.clone().multiply(o.matrixWorld) }))
    return list
  }, [source, name])
  return parts.map((p, i) => <Copies key={i} {...p} items={items} />)
}

export const paint = (geometry, hex) => {
  const g = geometry.index ? geometry.toNonIndexed() : geometry
  const c = new THREE.Color(hex)
  const colors = new Float32Array(g.attributes.position.count * 3)
  for (let i = 0; i < colors.length; i += 3) colors.set([c.r, c.g, c.b], i)
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  g.deleteAttribute('uv')
  return g
}

export function flowerGeometry() {
  const parts = [paint(new THREE.CylinderGeometry(0.008, 0.008, 0.12, 4).translate(0, 0.06, 0), 0x5aa845)]
  for (let i = 0; i < 5; i++) parts.push(paint(new THREE.IcosahedronGeometry(0.032, 0).translate(Math.cos(i * 1.257) * 0.042, 0.13, Math.sin(i * 1.257) * 0.042), 0xffffff))
  parts.push(paint(new THREE.IcosahedronGeometry(0.027, 0).translate(0, 0.145, 0), 0xffd23f))
  parts.forEach((g) => g.computeVertexNormals())
  return mergeGeometries(parts)
}

const PETALS = [0xff8fb1, 0xffffff, 0xffb347, 0xc7a0ff, 0xff7a6b].map((h) => new THREE.Color(h))
const petal = (it) => PETALS[Math.floor(it.tint * PETALS.length)]

function Flowers({ items }) {
  const { flower, material } = useMemo(
    () => ({
      flower: flowerGeometry(),
      material: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }),
    }),
    [],
  )
  useEffect(() => () => [flower, material].forEach((x) => x.dispose()), [flower, material])
  return (
    <Copies geometry={flower} material={material} items={items} tint={petal} />
  )
}

// A plank or post; the grain of the wood is in the normal map.
const GRAIN = new THREE.Vector2(0.55, 0.55)
export const Box = ({ color, size, ...props }) => (
  <mesh castShadow receiveShadow {...props}>
    <boxGeometry args={size} />
    <meshStandardMaterial color={color} roughness={0.78} normalMap={bump('wood')} normalScale={GRAIN} />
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

// Where the crates come down: a mess after the storm, a neat stack when it was tidied up.
const { pile: PILE, turn: PILE_TURN } = beachSpot()
export function BeachPile({ broken }) {
  const y = heightAt(PILE.x, PILE.z)
  return (
    <group position={[PILE.x, y, PILE.z]} rotation-y={PILE_TURN}>
      {broken ? (
        <>
          <Model name="crate_A_big" position={[-0.25, -0.05, 0.05]} rotation={[0.35, 0.5, 0.5]} scale={1.7} />
          <Model name="barrel" position={[0.42, 0.1, 0.1]} rotation={[1.5, 0, 0.7]} scale={1.6} />
          {[[-0.05, 0.42, 0.4], [0.35, 0.5, -0.7], [-0.6, 0.35, 1.3], [0.1, -0.3, 0.1], [0.65, -0.2, 0.9]].map(([x, z, turn], i) => (
            <Box key={i} color={i % 2 ? '#94623a' : '#b98a55'} size={[0.62, 0.05, 0.13]} position={[x, 0.03 + i * 0.012, z]} rotation={[0, turn, i % 2 ? 0.12 : -0.06]} />
          ))}
        </>
      ) : (
        <>
          <Model name="crate_A_big" position={[-0.22, 0, 0]} rotation-y={0.1} scale={1.6} />
          <Model name="crate_A_big" position={[0.24, 0, 0.02]} rotation-y={-0.08} scale={1.6} />
          <Model name="crate_A_big" position={[0.02, 0.36, 0]} rotation-y={0.3} scale={1.5} />
          <Model name="barrel" position={[0.62, 0, 0.1]} scale={1.5} />
        </>
      )}
    </group>
  )
}

const PLANKS = Array.from({ length: 9 }, (_, i) => i)
export function Pier({ broken = false }) {
  const boat = useRef()
  useFrame(({ clock }) => {
    if (!boat.current) return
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
      {broken && (
        <>
          <Box color="#94623a" size={[0.8, 0.06, 0.2]} position={[0.75, 0.05, 1.3]} rotation={[0.1, 0.9, 0.15]} />
          <Box color="#c98f55" size={[0.7, 0.06, 0.2]} position={[-0.8, 0.04, 1.7]} rotation={[-0.08, -0.5, -0.1]} />
          <Box color="#d79e63" size={[0.92, 0.07, 0.25]} position={[0.12, 0.17, 1.12]} rotation={[0.3, 0.2, 0.55]} />
          <Box color="#c98f55" size={[0.92, 0.07, 0.25]} position={[-0.1, 0.27, 1.92]} rotation={[-0.2, -0.1, -0.35]} />
        </>
      )}
      {PLANKS.filter((i) => !broken || i < 4 || i === 6).map((i) => (
        <Box key={i} color={i % 2 ? '#c98f55' : '#d79e63'} size={[0.92, 0.07, 0.25]} position={[0, 0.36, i * 0.28 - 0.3]} rotation-y={i % 3 ? 0.012 : -0.03} />
      ))}
      {[0.5, 1.9].flatMap((z) => [-0.42, 0.42].map((x) => <Box key={`${x}${z}`} color="#94623a" size={[0.1, 1.2, 0.1]} position={[x, 0, z]} />))}
      {!broken && <group ref={boat} position={[1.25, 0, 1.5]} rotation-y={-1.3}>
        <mesh geometry={hull} castShadow receiveShadow>
          <meshStandardMaterial color="#e8604c" roughness={0.7} />
        </mesh>
        <Box color="#f7e4c0" size={[1.15, 0.05, 0.42]} position={[0.02, 0.24, 0]} />
        <Box color="#8a5a34" size={[0.05, 1.35, 0.05]} position={[0.12, 0.85, 0]} />
        <mesh geometry={sail} position={[0.15, 0.4, 0]} castShadow>
          <meshStandardMaterial color="#fffaf0" side={THREE.DoubleSide} />
        </mesh>
      </group>}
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

// The person of a building during a lesson: stands at the door, cheers for a right answer, and moves the
// hands while `scene.current.talking`.
export function Resident({ name, at, turn, moment, scene }) {
  const { scene: people, animations } = useLoader(GLTFLoader, PEOPLE)
  const ref = useRef()
  const state = useMemo(() => {
    const model = cloneSkinned(people.getObjectByName(name))
    model.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true
        o.frustumCulled = false
      }
    })
    const mixer = new THREE.AnimationMixer(model)
    const clip = (move) => mixer.clipAction(animations.find((a) => a.name === `${name}:${move}`))
    return { model, mixer, idle: clip('Idle'), cheer: clip('Cheer'), talk: clip('Interact').setEffectiveTimeScale(0.7) }
  }, [people, animations, name])
  useEffect(() => {
    state.idle.play()
    state.talk.play().setEffectiveWeight(0)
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
    state.said = THREE.MathUtils.damp(state.said ?? 0, scene.current.talking ? 1 : 0, 7, dt)
    state.talk.setEffectiveWeight(state.said * (1 - weight))
    state.idle.setEffectiveWeight((1 - state.said) * (1 - weight))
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

// The mist over a land that is still hidden. When it opens, the clouds drift apart and are gone.
export function Mist({ land, open, onTap }) {
  const ref = useRef()
  const gone = useRef(open ? 1 : 0)
  const puffs = useMemo(() => {
    const rnd = random(land.x * 7 + 3)
    const list = [{ x: 0, z: 0, size: 2.3 }]
    for (const [n, r, size] of [[6, 3.3, 2], [11, 6, 1.7]]) for (let i = 0; i < n; i++) list.push({ x: Math.cos((i / n) * 6.283 + r) * r, z: Math.sin((i / n) * 6.283 + r) * r, size: size * (0.85 + rnd() * 0.3) })
    return list.map((p) => ({ ...p, y: 0.55 + rnd() * 0.5, turn: rnd() * 6.283, beat: rnd() * 6.283 }))
  }, [land])
  useFrame(({ clock }, dt) => {
    if (open) gone.current = Math.min(1, gone.current + Math.min(dt, 0.05) / 2.4)
    ref.current.visible = gone.current < 1
    if (!ref.current.visible) return
    const k = gone.current ** 2
    ref.current.children.forEach((o, i) => {
      const p = puffs[i]
      o.position.set(p.x * (1 + k * 1.3), p.y + k * 2.5 + Math.sin(clock.elapsedTime * 0.6 + p.beat) * 0.09, p.z * (1 + k * 1.3))
      o.scale.setScalar(p.size * (1 - k))
    })
  })
  return (
    <group
      ref={ref}
      position={[land.x, 0, land.z]}
      onClick={(e) => {
        if (open) return
        e.stopPropagation()
        onTap()
      }}
    >
      {puffs.map((p, i) => (
        <Model key={i} name={i % 3 ? 'cloud_big' : 'cloud_small'} shadow={false} rotation-y={p.turn} />
      ))}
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
    ['cloud_big', 25, 5.4, -13, 1.1],
    ['cloud_small', -24, 4.8, -14, 1],
    ['cloud_big', -23, 6, 10, 1],
    ['cloud_small', 21, 5, 14, 0.9],
    ['cloud_small', 1, 6.4, -28, 1.3],
  ]
  return (
    <group ref={ref}>
      {items.map(([name, x, y, z, s], i) => (
        <Model key={i} name={name} position={[x, y, z]} scale={s} rotation-y={i} />
      ))}
    </group>
  )
}

// What a grown building gets around it: supplies and a garden from level 2 (see Supplies), a gate with little flags and lamps from level 3.
export const GROWN = [0, 1.22, 1.42, 1.6]
const BUNTING = ['#ff7a6b', '#ffc83c', '#4fb8e8', '#7ccf5f', '#ff8fb1', '#ffc83c', '#4fb8e8']
// Little lamps on the gate, which shine in the evening.
const DIM = new THREE.Color('#fff3cf')
const SHINE = new THREE.Color(4, 2.2, 0.7)
function Bulbs() {
  const lamp = useRef()
  const geometry = useMemo(() => mergeGeometries(Array.from({ length: 8 }, (_, i) => (i - 3.5) * 0.25).map((x) => new THREE.IcosahedronGeometry(0.036, 1).translate(x, 1.05 + x * x * 0.26, 0.02))), [])
  useEffect(() => () => geometry.dispose(), [geometry])
  useFrame(() => {
    lamp.current.color.copy(DIM).lerp(SHINE, now.lamp)
  })
  return (
    <mesh geometry={geometry}>
      <meshBasicMaterial ref={lamp} />
    </mesh>
  )
}
export function Extras({ plot, level }) {
  const pennant = useMemo(() => new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-0.085, 0), new THREE.Vector2(0.085, 0), new THREE.Vector2(0, -0.17)])), [])
  useEffect(() => () => pennant.dispose(), [pennant])
  return (
    <group position={[plot.x, heightAt(plot.x, plot.z), plot.z]} rotation-y={plot.turn}>
      {level > 2 && (
        <group position={[0, 0, 1.3]}>
          {[-1, 1].map((s) => (
            <Box key={s} color="#a8713f" size={[0.07, 1.25, 0.07]} position={[s * 0.92, 0.62, 0]} />
          ))}
          {BUNTING.map((color, i) => {
            const x = (i - 3) * 0.27
            return (
              <mesh key={i} geometry={pennant} position={[x, 1.02 + x * x * 0.26, 0.02]} rotation-z={x * 0.45} castShadow>
                <meshStandardMaterial color={color} side={THREE.DoubleSide} roughness={0.9} />
              </mesh>
            )
          })}
          <Bulbs />
        </group>
      )}
    </group>
  )
}

// Barrels, crates and bushes of all grown buildings, and wood and stone on all empty plots. Each kind is
// drawn in one step for the whole island.
export function Supplies({ plots }) {
  const all = useMemo(() => {
    const out = { barrel: [], crate_A_big: [], bush: [], resource_lumber: [], resource_stone: [], flower: [] }
    const add = (plot, name, x, z, turn, scale, up = 0) => {
      const [s, c] = [Math.sin(plot.turn), Math.cos(plot.turn)]
      out[name].push({ tint: ((x * 7.3 + z * 3.1) % 1 + 1) % 1, x: plot.x + x * c + z * s, y: heightAt(plot.x, plot.z) + up, z: plot.z - x * s + z * c, turn: plot.turn + turn, scale })
    }
    for (const { id, stage } of plots) {
      const plot = plotById(id)
      const side = plot.x > 0 ? -1 : 1 // the flag of the exam stands on the other side
      if (stage < ROOF) {
        // in the middle of an empty plot, next to the walls as soon as somebody builds
        const far = stage ? 1.3 : 0.45
        add(plot, 'resource_lumber', -far, stage ? 0.75 : -0.25, stage ? 1.4 : 0.5, 1.2, 0.02)
        add(plot, 'resource_stone', far, stage ? 0.75 : -0.3, 0, 1.1, 0.02)
      } else if (stage > ROOF) {
        add(plot, 'barrel', side * 1.32, 0.62, 0, 1.5)
        add(plot, 'crate_A_big', side * 1.4, 0.2, 0.3, 1.4)
        add(plot, 'bush', side * 1.05, 1.12, 0, 1.3)
        // the garden: bushes at the back and flowers along the way to the door
        for (const s of [-1, 1]) add(plot, 'bush', s * 1.25, -0.75, 0, 1.1)
        for (const s of [-1, 1]) for (let i = 0; i < 4; i++) add(plot, 'flower', s * (0.62 + (i % 2) * 0.13), 1.02 + i * 0.17, i * 1.3, 1.5)
      }
    }
    return out
  }, [plots.map((p) => `${p.id}${p.stage}`).join()])
  const { flower, ...packed } = all
  return (
    <>
      {Object.entries(packed).map(([name, items]) => (
        <ModelCopies key={name} name={name} items={items} />
      ))}
      <Flowers items={flower} />
    </>
  )
}

// ---- Buildings ----
// How much of the walls stands on the steps 1 to 4 of village.js; a model can have its own heights.
const WALLS = [0, 0.3, 0.62, 1]
const RISE_AFTER = 1.5 // seconds until the camera is there
const RISE = 2.6
const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const BOARDS = [0xd79e63, 0xc98f55]

// The house up to `cut` (a ref with 0-1), open at the top, with a wooden floor on the highest walls.
function Walls({ name, cut, scale, ground }) {
  const source = useModel(name)
  const { object, plane, size, materials } = useMemo(() => {
    const plane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0)
    const materials = []
    const copy = source.clone()
    copy.traverse((o) => {
      if (!o.isMesh) return
      o.castShadow = true
      o.receiveShadow = true
      o.material = Object.assign(o.material.clone(), { side: THREE.DoubleSide, clippingPlanes: [plane], clipShadows: true })
      materials.push(o.material)
    })
    copy.position.set(0, 0, 0)
    copy.rotation.set(0, 0, 0)
    copy.updateMatrixWorld(true)
    return { object: copy, plane, materials, size: new THREE.Box3().setFromObject(copy).getSize(new THREE.Vector3()) }
  }, [source])
  useEffect(() => () => materials.forEach((m) => m.dispose()), [materials])
  const floor = useRef()
  const planks = useMemo(() => {
    const [w, d] = [Math.min(size.x, 1.1) * 0.62, Math.min(size.z, 1.1) * 0.62]
    return mergeGeometries(Array.from({ length: 6 }, (_, k) => paint(new THREE.BoxGeometry(w / 6 - 0.008, 0.03, d).translate(((k + 0.5) / 6 - 0.5) * w, 0, 0), BOARDS[k % 2])))
  }, [size])
  useEffect(() => () => planks.dispose(), [planks])
  useFrame(() => {
    const y = size.y * cut.current
    plane.constant = ground + y * scale
    floor.current.position.y = y - 0.05
    floor.current.visible = cut.current < 0.99
  })
  return (
    <>
      <primitive object={object} />
      <mesh ref={floor} geometry={planks} material={PAINTED} castShadow receiveShadow />
    </>
  )
}

// The foundation: a low wall of stone around earth, with the first posts and a plan of the door.
const STONE = [0xaeb7c1, 0x9aa4b0, 0xbcc4cd]
let footing
function footingGeometry() {
  if (footing) return footing
  const parts = [paint(new THREE.BoxGeometry(1.2, 0.04, 1.1).translate(0, 0.03, 0), 0xa9784c)]
  const block = (x, z, w, d) => parts.push(paint(new THREE.BoxGeometry(w - 0.015, 0.2, d - 0.015).translate(x, 0.09 + (parts.length % 3) * 0.008, z), STONE[parts.length % 3]))
  for (let i = 0; i < 5; i++) {
    const at = (i - 2) * 0.27
    block(at, -0.55, 0.26, 0.17)
    block(-0.6, at, 0.17, 0.26)
    block(0.6, at, 0.17, 0.26)
    if (i !== 2) block(at, 0.55, 0.26, 0.17) // the gap is for the door
  }
  for (const x of [-0.6, 0.6]) for (const z of [-0.55, 0.55]) parts.push(paint(new THREE.BoxGeometry(0.07, 0.62, 0.07).translate(x, 0.31, z), 0xa8713f))
  footing = mergeGeometries(parts)
  return footing
}
const PAINTED = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 })
const Footing = () => <mesh geometry={footingGeometry()} material={PAINTED} castShadow receiveShadow />

// A building on its plot. `stage` 0 is an empty plot, 1 the foundation, 2 and 3 the floors, from 4 on the
// finished house. A new stage waits for the camera, then the walls rise, with dust and confetti at the end.
export function Building({ model, stage = 4, scale = 1.5, fit = 1, plot, onTap }) {
  const [shown, setShown] = useState(stage)
  const [burst, setBurst] = useState(null)
  const cut = useRef(WALLS[Math.min(stage, 4) - 1] ?? 0)
  const move = useRef(null)
  const body = useRef()
  useEffect(() => {
    if (stage === shown) return
    const first = shown === 0
    const quick = still()
    move.current = { from: cut.current, to: WALLS[Math.min(stage, 4) - 1] ?? 0, at: performance.now() / 1000 + (quick || first ? 0 : RISE_AFTER), time: quick ? 0.01 : first ? 0.6 : RISE, first }
    if (first || stage < 1) setShown(stage)
  }, [stage])
  useFrame(() => {
    const m = move.current
    if (!m) return
    const t = (performance.now() / 1000 - m.at) / m.time
    if (t < 0) return
    if (!m.started) {
      m.started = true
      setBurst({ kind: 'dust', n: m.at })
    }
    const k = Math.min(1, t)
    const soft = k * k * (3 - 2 * k)
    cut.current = m.from + (m.to - m.from) * soft
    if (m.first) body.current.scale.setScalar(0.4 + 0.6 * soft)
    if (k < 1) return
    move.current = null
    body.current.scale.setScalar(1)
    setShown(stage)
    if (!m.first && stage > 1) setBurst({ kind: 'confetti', n: m.at + 1 })
  })
  const size = scale * fit
  const ground = heightAt(plot.x, plot.z)
  const works = shown > 0 && shown < 4
  return (
    <group
      position={[plot.x, ground, plot.z]}
      rotation-y={plot.turn}
      onClick={(e) => {
        if (e.delta > 8) return // the island was dragged
        e.stopPropagation()
        onTap?.()
      }}
      onPointerOver={() => (document.body.style.cursor = 'pointer')}
      onPointerOut={() => (document.body.style.cursor = '')}
    >
      {shown < 4 && (
        <mesh rotation-x={-Math.PI / 2} position-y={0.02} receiveShadow>
          <circleGeometry args={[1.05, 28]} />
          <meshStandardMaterial color="#e9c88c" roughness={1} />
        </mesh>
      )}
      <group ref={body}>
        {works && <Footing />}
        {works && (
          <group scale={size}>
            <Walls name={model} cut={cut} scale={size} ground={ground} />
          </group>
        )}
        {works && shown > 1 && <Model name="scaffolding" scale={1.1} rotation-y={Math.PI} />}
        {shown >= 4 && <Model name={model} scale={size} />}
      </group>
      {burst && <Burst key={burst.n} kind={burst.kind} />}
    </group>
  )
}
