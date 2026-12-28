import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useLoader } from '@react-three/fiber'
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { bump } from './bumps.js'
import { uniforms as light } from './daylight.js'
import { Burst } from './Particles.jsx'
import { heightAt, PIER, plotById, random } from './terrain.js'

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

export function Plants({ palms, flowers }) {
  const { flower, material } = useMemo(
    () => ({
      flower: flowerGeometry(),
      material: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }),
    }),
    [],
  )
  useEffect(() => () => [flower, material].forEach((x) => x.dispose()), [flower, material])
  return (
    <>
      <ModelCopies name="palm" items={palms} />
      <Copies geometry={flower} material={material} items={flowers} tint={petal} />
    </>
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

// What a grown building gets around it: supplies from level 2 (see Supplies), a gate with little flags from level 3.
export const GROWN = [0, 1.22, 1.42, 1.6]
const BUNTING = ['#ff7a6b', '#ffc83c', '#4fb8e8', '#7ccf5f', '#ff8fb1', '#ffc83c', '#4fb8e8']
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
        </group>
      )}
    </group>
  )
}

// Barrels, crates and bushes of all grown buildings, and wood and stone on all empty plots. Each kind is
// drawn in one step for the whole island.
export function Supplies({ plots }) {
  const all = useMemo(() => {
    const out = { barrel: [], crate_A_big: [], bush: [], resource_lumber: [], resource_stone: [] }
    const add = (plot, name, x, z, turn, scale, up = 0) => {
      const [s, c] = [Math.sin(plot.turn), Math.cos(plot.turn)]
      out[name].push({ x: plot.x + x * c + z * s, y: heightAt(plot.x, plot.z) + up, z: plot.z - x * s + z * c, turn: plot.turn + turn, scale })
    }
    for (const { id, step, level } of plots) {
      const plot = plotById(id)
      const side = plot.x > 0 ? -1 : 1 // the flag of the exam stands on the other side
      if (step === 0) {
        add(plot, 'resource_lumber', -0.45, -0.25, 0.5, 1.2, 0.02)
        add(plot, 'resource_stone', 0.45, -0.3, 0, 1.1, 0.02)
      } else if (step === 4 && level > 1) {
        add(plot, 'barrel', side * 1.32, 0.62, 0, 1.5)
        add(plot, 'crate_A_big', side * 1.4, 0.2, 0.3, 1.4)
        add(plot, 'bush', side * 1.05, 1.12, 0, 1.3)
      }
    }
    return out
  }, [plots.map((p) => `${p.id}${p.step}${p.level}`).join()])
  return Object.entries(all).map(([name, items]) => <ModelCopies key={name} name={name} items={items} />)
}

const ease = (t) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2

// A building on its plot. `step` 0 is an empty plot, 1-3 the building site, 4 the finished building;
// every new step pops up.
export function Building({ model, step, scale = 1.5, fit = 1, plot, onTap }) {
  const ref = useRef()
  const born = useRef(null)
  const before = useRef(step)
  const grown = useRef(false)
  if (before.current !== step) {
    before.current = step
    grown.current = true
  }
  useLayoutEffect(() => {
    // the first drawing stands still, later steps pop
    born.current = born.current === null ? -9 : performance.now() / 1000
  }, [step, scale])
  useFrame(() => {
    const t = Math.min(1, (performance.now() / 1000 - born.current) / 0.5)
    const k = t < 0 || born.current === -9 ? 1 : ease(t)
    const s = step === 4 ? scale * fit : scale
    ref.current.scale.set(s * (2 - k), s * k, s * (2 - k))
  })
  const name = step === 4 ? model : [null, 'stage_A', 'stage_B', 'stage_C'][step]
  return (
    <group
      position={[plot.x, heightAt(plot.x, plot.z), plot.z]}
      rotation-y={plot.turn}
      onClick={(e) => {
        if (e.delta > 8) return // the island was dragged
        e.stopPropagation()
        onTap?.()
      }}
      onPointerOver={() => (document.body.style.cursor = 'pointer')}
      onPointerOut={() => (document.body.style.cursor = '')}
    >
      {step === 0 && (
          <mesh rotation-x={-Math.PI / 2} position-y={0.02} receiveShadow>
            <circleGeometry args={[1.05, 28]} />
            <meshStandardMaterial color="#e9c88c" roughness={1} />
          </mesh>
      )}
      <group ref={ref}>{name && <Model name={name} />}</group>
      {step > 0 && step < 4 && <Model name="scaffolding" scale={1.15} />}
      {grown.current && step > 0 && <Burst key={step} kind={step === 4 ? 'confetti' : 'dust'} />}
    </group>
  )
}
