import { Suspense, useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Html, MapControls, PerformanceMonitor } from '@react-three/drei'
import * as THREE from 'three'
import { Ground, Sea } from './Land.jsx'
import { Bench, Building, Clouds, Model, ModelCopies, Pier, Pip3D, Plants, Resident, Walker } from './Things.jsx'
import { heightAt, HOME, PLOTS, scatter, visitSpot } from './terrain.js'

const SKY = '#a9e2f5'

// Things people use, placed by hand along the paths.
const PROPS = [
  ['streetlight', 1.35, -1.25, 0.8, 1.15],
  ['streetlight', -1.45, -1.15, 2.4, 1.15],
  ['streetlight', 1.2, 2.9, 0.4, 1.15],
  ['barrel', 2.55, 5.85, 0, 1.5],
  ['crate_A_big', 2.25, 5.5, 0.4, 1.5],
  ['crate_long_A', 3.95, 6.3, 0.9, 1.5],
  ['sack', 2.7, 5.4, 0.4, 1.8],
  ['wheelbarrow', -1.7, -4.6, 0.8, 1.4],
]
const BENCHES = [
  { x: 1.3, z: 1.45, turn: -2.4 },
  { x: -1.35, z: 1.25, turn: 2.3 },
]
const BIG = [
  ['mountain_A_grass_trees', -2.6, -6.1, 0.4, 1.55],
  ['mountain_B_grass', 1.6, -6.7, 2.2, 1.45],
  ['hills_A_trees', -6.4, -3.6, 1, 1.15],
  ['hills_B', 5.9, -4.6, 0.3, 1.25],
]
const ROUTES = [
  ['Mage', [[0.75, 0.45], [3.3, 1.35], [0.75, 0.45], [0.35, 3.1]], 0],
  ['Rogue', [[-0.8, 0.2], [-3.1, -1.55], [-0.8, 0.2], [-3, 1.55]], 1],
  ['Barbarian', [[2.95, 6.7], [0.6, 4.95], [2.95, 6.7], [3.55, 8]], 1],
]

function Lights() {
  const sun = useRef()
  useEffect(() => {
    const c = sun.current.shadow.camera
    Object.assign(c, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 45 })
    c.updateProjectionMatrix()
  }, [])
  return (
    <>
      <hemisphereLight args={['#e8f8ff', '#c9b98a', 1.75]} />
      <directionalLight ref={sun} position={[9, 16, 8]} intensity={2.3} color="#fff0d2" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.03} shadow-radius={3} />
    </>
  )
}

const OVERVIEW = 0.68 // how steeply the camera looks down on the whole island
const mix = THREE.MathUtils.lerp

// Moves the camera: a flight to the island at the start, down to a building for a lesson, and back up.
// During a lesson the scene is shifted to the part of the screen the question leaves free.
function Camera({ controls, visit }) {
  const { camera, size } = useThree()
  const tall = size.width < size.height
  const move = useRef(null)
  const home = useRef(null)
  const shift = useRef([0, 0])
  const first = useRef(true)

  useEffect(() => {
    const c = controls.current
    const now = { eye: camera.position.clone(), look: c.target.clone(), shift: [...shift.current] }
    let to
    if (visit) {
      home.current ??= { eye: now.eye, look: now.look }
      const spot = visitSpot(visit, tall ? 10.5 : 8)
      const ground = heightAt(visit.x, visit.z)
      to = { eye: new THREE.Vector3(spot.camera.x, ground + (tall ? 3.1 : 2.5), spot.camera.z), look: new THREE.Vector3(spot.look.x, ground + 0.95, spot.look.z), shift: tall ? [0, 0.27] : [0.23, 0] }
    } else if (first.current) {
      const far = tall ? 39 : 23
      const at = (turn, dist) => new THREE.Vector3(Math.sin(turn) * Math.cos(OVERVIEW) * dist, Math.sin(OVERVIEW) * dist, Math.cos(turn) * Math.cos(OVERVIEW) * dist)
      now.eye = at(1.15, far * 1.7)
      now.look = new THREE.Vector3(0, 0, tall ? 0.4 : 0.9)
      to = { eye: at(0.25, far), look: now.look, shift: [0, 0] }
    } else if (home.current) {
      to = { ...home.current, shift: [0, 0] }
      home.current = null
    } else return
    first.current = false
    move.current = { from: now, to, t: 0 }
    c.enabled = false
  }, [visit, tall])

  useFrame((_, dt) => {
    const m = move.current
    if (!m) return
    m.t = Math.min(1, m.t + Math.min(dt, 0.05) / 1.5)
    const k = m.t < 0.5 ? 4 * m.t ** 3 : 1 - (-2 * m.t + 2) ** 3 / 2
    camera.position.lerpVectors(m.from.eye, m.to.eye, k)
    const c = controls.current
    c.target.lerpVectors(m.from.look, m.to.look, k)
    camera.lookAt(c.target)
    shift.current = [mix(m.from.shift[0], m.to.shift[0], k), mix(m.from.shift[1], m.to.shift[1], k)]
    if (m.t >= 1) {
      move.current = null
      c.enabled = !visit
    }
  })
  // The shift follows the size of the window too.
  useFrame(() => {
    const [x, y] = shift.current
    if (x || y) camera.setViewOffset(size.width, size.height, x * size.width, y * size.height, size.width, size.height)
    else if (camera.view?.enabled) camera.clearViewOffset()
  })
  return null
}

// Keeps the middle of the view on the island.
function keepNear(e) {
  const c = e?.target
  if (!c?.enabled) return
  const length = Math.hypot(c.target.x, c.target.z)
  if (length > 7) {
    const k = 7 / length
    const dx = c.target.x * (k - 1)
    const dz = c.target.z * (k - 1)
    c.target.x += dx
    c.target.z += dz
    c.object.position.x += dx
    c.object.position.z += dz
  }
  c.target.y = 0
}

function Meter({ onFps }) {
  const seen = useRef({ n: 0, from: performance.now() })
  const gl = useThree((s) => s.gl)
  useFrame(() => {
    const s = seen.current
    s.n += 1
    const now = performance.now()
    if (now - s.from > 1000) {
      onFps(Math.round((s.n * 1000) / (now - s.from)), gl.info.render)
      seen.current = { n: 0, from: now }
    }
  })
  return null
}

const LIFT = { market: 1.85, lumbermill: 1.95, windmill: 1.75, home_B: 2.3, blacksmith: 1.95 }

function Sign({ plot, model, step, icon, name, active, onTap }) {
  const lift = step === 0 ? 1 : step === 4 ? LIFT[model] : 1.7
  return (
    <Html position={[plot.x, heightAt(plot.x, plot.z) + lift, plot.z]} center zIndexRange={[20, 0]}>
      <button type="button" className={`plot-sign ${step === 4 ? '' : 'is-empty'} ${active ? 'is-active' : ''}`} onClick={onTap}>
        <span aria-hidden="true">{step === 4 ? icon : '🔨'}</span> {name}
      </button>
    </Html>
  )
}

// `visit` is the id of the plot where a lesson is going on, or null for the view of the whole island.
// `moment` is what Pip and the resident react to: { mood, say, at, n }.
export default function IslandWorld({ plots, active, visit, moment, onPlot, onPip, onFps, ready, onReady }) {
  const controls = useRef()
  const visited = visit ? PLOTS.find((p) => p.id === visit) : null
  const spot = visited && visitSpot(visited)
  const host = visit && plots.find((p) => p.id === visit).resident
  const pip = spot ? spot.pip : { x: 1.05, z: -3.3 }
  const nature = useMemo(() => {
    const all = scatter()
    // clear of the hills and the things placed by hand
    const free = (it) => BIG.every(([, x, z, , s]) => Math.hypot(it.x - x, it.z - z) > s * 0.95) && PROPS.every(([, x, z]) => Math.hypot(it.x - x, it.z - z) > 0.4) && BENCHES.every((b) => Math.hypot(it.x - b.x, it.z - b.z) > 0.6)
    return Object.fromEntries(Object.entries(all).map(([k, v]) => [k, v.filter(free)]))
  }, [])
  return (
    <Canvas flat shadows="percentage" dpr={[1, 1.75]} camera={{ fov: 38, near: 0.5, far: 120, position: [8, 20, 26] }} gl={{ antialias: true, powerPreference: 'high-performance' }}>
      <color attach="background" args={[SKY]} />
      <PerformanceAdapter />
      <Lights />
      <Suspense fallback={null}>
        <Ready onReady={onReady} />
        <Ground />
        <Sea sky={SKY} />
        {['tree_single_A', 'tree_single_B', 'bush', 'rock_single_A', 'rock_single_C'].map((k) => (
          <ModelCopies key={k} name={k} items={nature[k]} />
        ))}
        <Plants palms={nature.palm} flowers={nature.flower} />
        {[...BIG, ...PROPS].map(([name, x, z, turn, s], i) => (
          <Model key={i} name={name} grassy={i < BIG.length} position={[x, heightAt(x, z) - (i < BIG.length ? 0.03 : 0), z]} rotation-y={turn} scale={s} />
        ))}
        <Model name="well" position={[0, heightAt(0, 0), 0]} rotation-y={0.4} scale={1.15} />
        {BENCHES.map((b) => (
          <Bench key={b.x} {...b} />
        ))}
        <Pier />
        <Building model="home_A" step={4} scale={1.75} plot={HOME} onTap={() => onPlot('home')} />
        {plots.map(({ id, model, step }) => (
          <Building key={id} model={model} step={step} plot={PLOTS.find((p) => p.id === id)} onTap={() => onPlot(id)} />
        ))}
        {ROUTES.filter(([name]) => name !== host).map(([name, route, start]) => (
          <Walker key={name} name={name} route={route} start={start} />
        ))}
        {host && <Resident key={visit} name={host} at={spot.resident} turn={spot.turn} moment={moment} />}
        <Pip3D position={[pip.x, heightAt(pip.x, pip.z), pip.z]} turn={spot ? spot.turn - 0.15 : 0} onTap={onPip} moment={moment}>
          {visit && moment.say && (
            <Html position={[0.1, 1.12, 0]} center zIndexRange={[20, 0]}>
              <p className="island-say" key={moment.n} role="status">
                {moment.say}
              </p>
            </Html>
          )}
        </Pip3D>
        <Clouds />
      </Suspense>
      {ready && !visit && plots.map((p) => <Sign key={p.id} {...p} plot={PLOTS.find((x) => x.id === p.id)} active={active === p.id} onTap={() => onPlot(p.id)} />)}
      <MapControls ref={controls} makeDefault enableDamping dampingFactor={0.08} minDistance={6} maxDistance={46} minPolarAngle={0.35} maxPolarAngle={1.2} onChange={keepNear} touches={{ ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE }} />
      <Camera controls={controls} visit={visited} />
      <Meter onFps={onFps} />
    </Canvas>
  )
}

// Draws with fewer pixels when the device cannot keep up.
function PerformanceAdapter() {
  const setDpr = useThree((s) => s.setDpr)
  const top = Math.min(window.devicePixelRatio, 1.75)
  return <PerformanceMonitor bounds={() => [40, 58]} onChange={({ factor }) => setDpr(Math.max(0.8, Math.round((0.8 + (top - 0.8) * factor) * 10) / 10))} factor={1} />
}

function Ready({ onReady }) {
  useEffect(() => {
    onReady()
  }, [])
  return null
}
