import { Suspense, useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Html, MapControls, PerformanceMonitor } from '@react-three/drei'
import * as THREE from 'three'
import { Ground, Sea } from './Land.jsx'
import { Bench, Building, Clouds, Model, ModelCopies, Pier, Pip3D, Plants, Walker } from './Things.jsx'
import { heightAt, HOME, PLOTS, scatter } from './terrain.js'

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

// Comes closer to the island at the start, and shows all of its width on a narrow phone.
function Camera({ controls }) {
  const { camera, size } = useThree()
  const t = useRef(0)
  const tall = size.width < size.height
  const far = tall ? 39 : 23
  useFrame((_, dt) => {
    if (t.current >= 1) return
    t.current = Math.min(1, t.current + Math.min(dt, 0.05) / 1.8)
    const k = 1 - (1 - t.current) ** 3
    const dist = far * (1.7 - 0.7 * k)
    const turn = 0.25 + (1 - k) * 0.9
    const up = 0.68
    camera.position.set(Math.sin(turn) * Math.cos(up) * dist, Math.sin(up) * dist, Math.cos(turn) * Math.cos(up) * dist)
    controls.current?.target.set(0, 0, tall ? 0.4 : 0.9)
    controls.current?.update()
  })
  return null
}

// Keeps the middle of the view on the island.
function keepNear(e) {
  const c = e?.target
  if (!c) return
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

export default function IslandWorld({ plots, active, onPlot, onPip, cheer, onFps, ready, onReady }) {
  const controls = useRef()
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
        {ROUTES.map(([name, route, start]) => (
          <Walker key={name} name={name} route={route} start={start} />
        ))}
        <Pip3D position={[1.05, heightAt(1.05, -3.3), -3.3]} onTap={onPip} cheer={cheer} />
        <Clouds />
      </Suspense>
      {ready && plots.map((p) => <Sign key={p.id} {...p} plot={PLOTS.find((x) => x.id === p.id)} active={active === p.id} onTap={() => onPlot(p.id)} />)}
      <MapControls ref={controls} makeDefault enableDamping dampingFactor={0.08} minDistance={6} maxDistance={46} minPolarAngle={0.35} maxPolarAngle={1.2} onChange={keepNear} touches={{ ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE }} />
      <Camera controls={controls} />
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
