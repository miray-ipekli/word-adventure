import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree, events as pointerEvents } from '@react-three/fiber'
import { Html, MapControls, PerformanceMonitor } from '@react-three/drei'
import * as THREE from 'three'
import { Ground, Sea } from './Land.jsx'
import { Film, quality, SkyDome, SkyLight } from './Look.jsx'
import { Butterflies, Motes } from './Particles.jsx'
import { Bench, BeachPile, Building, Clouds, Extras, GROWN, Mist, Model, ModelCopies, Pier, Resident, Supplies, Walker } from './Things.jsx'
import { Crates, PicnicTable, TableBenches, Undersea } from './GameScenes.jsx'
import { useT } from '../lib/i18n.js'
import { isWinter } from '../winter/season.js'
import { PARTS, ROOF } from '../lib/village.js'
import Hero from './Hero.jsx'
import { LAND_NAMES } from './buildings.js'
import { GAME_ICONS, GAME_NAMES } from './FlatIsland.jsx'
import Winter from './Winter.jsx'
import { FOOD } from '../lib/pets.js'
import { Decorations, Ghost } from './Decor.jsx'
import { decorKind } from '../lib/decor.js'
import { inTheWay } from './placing.js'
import { WildThings } from './Wild.jsx'
import { now } from './daylight.js'
import { Daylight, Fireflies, Pools } from './Daylight.jsx'
import Pip3D from './Pip3D.jsx'
import { Merchant } from './Merchant.jsx'
import { BetterBeach, BetterPier, BetterTable } from './Improved.jsx'
import { ARCH, beachSpot, BENCHES, BIG, CASTLE, DEEP, heightAt, hides, HOME, LANDS, MERCHANT, nature as plants, pierSpot, plotById, PLOTS, PROPS, TABLE, shore, tableView, visitSpot, WRECK } from './terrain.js'

const SKY = '#a9e2f5'

const ROUTES = [
  ['Mage', [[0.75, 0.45], [3.3, 1.35], [0.75, 0.45], [0.35, 3.1]], 0],
  ['Rogue', [[-0.8, 0.2], [-3.1, -1.55], [-0.8, 0.2], [-3, 1.55]], 1],
  ['Barbarian', [[2.95, 6.7], [0.6, 4.95], [2.95, 6.7], [3.55, 8]], 1],
]

// The shadow map follows the view: close to a building it covers little ground and is sharp there. It moves
// in whole pixels of its own, so the edges of the shadows do not shimmer.
const SHARP = 2048
const across = new THREE.Vector3()
const along = new THREE.Vector3()
const UP = new THREE.Vector3(0, 1, 0)
function Lights() {
  const sun = useRef()
  const sky = useRef()
  const at = useMemo(() => new THREE.Vector3(), [])
  useFrame(({ camera, controls, size }) => {
    sun.current.color.copy(now.sun)
    sun.current.intensity = now.power
    sky.current.color.copy(now.sky)
    sky.current.groundColor.copy(now.ground)
    sky.current.intensity = now.fill
    if (!controls?.target) return
    across.crossVectors(UP, now.dir).normalize()
    along.crossVectors(now.dir, across)
    const { target } = controls
    const dist = camera.position.distanceTo(target)
    const need = Math.max(11, dist * (size.width < size.height ? 0.62 : 0.8) + 2)
    const r = [11, 15, 20, 27, 34].find((n) => n >= need) ?? 34
    const { shadow } = sun.current
    if (shadow.camera.right !== r) {
      Object.assign(shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 110 })
      shadow.camera.updateProjectionMatrix()
      shadow.normalBias = 0.02 + r * 0.0013
    }
    const px = (2 * r) / SHARP
    const a = Math.round(target.dot(across) / px) * px
    const b = Math.round(target.dot(along) / px) * px
    at.copy(across).multiplyScalar(a).addScaledVector(along, b)
    sun.current.target.position.copy(at)
    sun.current.target.updateMatrixWorld()
    sun.current.position.copy(at).addScaledVector(now.dir, 55)
  })
  return (
    <>
      <hemisphereLight ref={sky} />
      <directionalLight ref={sun} castShadow shadow-mapSize={[SHARP, SHARP]} shadow-bias={-0.0004} shadow-radius={2.5} />
    </>
  )
}

const OVERVIEW = 0.68 // how steeply the camera looks down on the whole island
const mix = THREE.MathUtils.lerp
const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

// Where the camera goes for a lesson at `visit` (a plot) or for a mini game: { eye, look, shift }.
function goal(visit, game, { width, height }) {
  const tall = width < height
  const v = (p, y) => new THREE.Vector3(p.x, y, p.z)
  if (visit) {
    const spot = visitSpot(visit, tall ? 10.5 : 8)
    const ground = heightAt(visit.x, visit.z)
    const up = (visit.far ?? 0) * 0.2
    return { eye: v(spot.camera, ground + (tall ? 3.1 : 2.5) + up), look: v(spot.look, ground + 0.95 + up), shift: tall ? [0, 0.27] : [0.23, 0] }
  }
  if (game === 'falling') {
    const spot = beachSpot(tall)
    return { eye: v(spot.camera, 2.6), look: v(spot.look, 1.75), shift: [0, tall ? 0.17 : 0.09] }
  }
  if (game === 'memory') {
    const { camera, look } = tableView(width, height)
    const top = heightAt(TABLE.x, TABLE.z) + TABLE.height
    return { eye: v(camera, top + camera.up), look: v(look, top), shift: [0, 0] }
  }
  if (game === 'dive') {
    const spot = pierSpot(tall)
    return { eye: v(spot.camera, 1.7), look: v(spot.look, 0.1), shift: [0, 0] }
  }
  return null
}

// Moves the camera: a flight to the island at the start, down to a building or a mini game, and back
// up. The scene is then shifted to the part of the screen the question leaves free. `under` is the
// dive below the pier, where the camera follows Pip.
function Camera({ controls, visit, game, under, scene, look, wide }) {
  const { camera, size } = useThree()
  const tall = size.width < size.height
  const busy = !!(visit || game)
  const move = useRef(null)
  const home = useRef(null)
  const shift = useRef([0, 0])
  const first = useRef(true)

  useEffect(() => {
    const c = controls.current
    const now = { eye: camera.position.clone(), look: c.target.clone(), shift: [...shift.current] }
    let to
    if (busy) {
      home.current ??= { eye: now.eye, look: now.look, wish: look }
      to = goal(visit, game, size)
    } else if (first.current) {
      const far = tall ? 42 : wide ? 31 : 26 // the trading boat in the south is in the picture too
      const at = (turn, dist) => new THREE.Vector3(Math.sin(turn) * Math.cos(OVERVIEW) * dist, Math.sin(OVERVIEW) * dist, Math.cos(turn) * Math.cos(OVERVIEW) * dist)
      now.eye = at(1.15, far * 1.7)
      now.look = new THREE.Vector3(tall ? -0.35 : 0, 0, tall ? 0.4 : 2.1)
      to = { eye: at(0.25, far), look: now.look, shift: [0, 0] }
    } else if (home.current && home.current.wish === look) {
      to = { eye: home.current.eye, look: home.current.look, shift: [0, 0] }
      home.current = null
    } else if (look) {
      home.current = null // a look that was asked for during a game goes before the way back
      const land = look.at ?? LANDS.find((l) => l.id === look.id) ?? { x: 0, z: 0 }
      const dist = look.near ? (tall ? 6.5 : 5) : look.at ? (tall ? 19 : 13) : tall ? 33 : 21
      const at = new THREE.Vector3(land.x, 0, land.z + 0.6)
      to = { eye: at.clone().add(new THREE.Vector3(0, Math.sin(OVERVIEW) * dist, Math.cos(OVERVIEW) * dist)), look: at, shift: [0, 0] }
    } else return
    first.current = false
    move.current = { from: now, to, t: 0 }
    c.enabled = false
    // the board of the memory cards follows the exact size of the window
  }, [visit, game, look, game === 'memory' ? `${size.width}/${size.height}` : tall])

  // Back at the pier after the dive.
  const wasUnder = useRef(false)
  useFrame((_, dt) => {
    const c = controls.current
    if (under) {
      wasUnder.current = true
      const y = DEEP.y + (scene.current.level ?? 0) + (tall ? 0.1 : 0.2)
      camera.position.set(0, y + 0.5, tall ? 8.6 : 7.4)
      c.target.set(0, y, 0)
      camera.lookAt(c.target)
      shift.current = tall ? [0, 0.1] : [0.2, 0]
      return
    }
    if (wasUnder.current) {
      wasUnder.current = false
      const { eye, look } = goal(null, 'dive', size)
      camera.position.copy(eye)
      c.target.copy(look)
      shift.current = [0, 0]
      if (move.current) Object.assign(move.current.from, { eye: eye.clone(), look: look.clone(), shift: [0, 0] })
    }
    const m = move.current
    if (!m) return
    m.t = Math.min(1, m.t + (still() ? 1 : Math.min(dt, 0.05) / 1.5))
    const k = m.t < 0.5 ? 4 * m.t ** 3 : 1 - (-2 * m.t + 2) ** 3 / 2
    camera.position.lerpVectors(m.from.eye, m.to.eye, k)
    c.target.lerpVectors(m.from.look, m.to.look, k)
    camera.lookAt(c.target)
    shift.current = [mix(m.from.shift[0], m.to.shift[0], k), mix(m.from.shift[1], m.to.shift[1], k)]
    if (m.t >= 1) {
      move.current = null
      c.enabled = !busy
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

// Where the sea breaks: at the bow of the wreck, the rock arch and the posts of the pier.
const SPRAY = [[-2.4, 0.4], [2.5, -0.9]].map(([a, b]) => [ARCH.x + a * Math.cos(ARCH.turn) + b * Math.sin(ARCH.turn), 0.05, ARCH.z - a * Math.sin(ARCH.turn) + b * Math.cos(ARCH.turn)])
for (let a = 0; a < 6.283; a += 0.42) {
  let r = 7
  while (shore(Math.cos(a) * r, Math.sin(a) * r) > -0.35) r += 0.05
  SPRAY.push([Math.cos(a) * r, 0, Math.sin(a) * r])
}
const CHIMNEY = [[HOME.x + 0.42, heightAt(HOME.x, HOME.z) + 1.55, HOME.z - 0.1]]

// Keeps the middle of the view on the island.
const keepNear = (open) => (e) => {
  const c = e?.target
  if (!c?.enabled) return
  const { x, z } = c.target
  // the nearest point on the lines from the middle to the open lands, and how far one may go from there
  let best = { x: 0, z: 0, over: Math.hypot(x, z) - 7, r: 7 }
  for (const l of LANDS.filter((l) => open.includes(l.id))) {
    const t = Math.min(1, Math.max(0, (x * l.x + z * l.z) / (l.x ** 2 + l.z ** 2)))
    const over = Math.hypot(x - l.x * t, z - l.z * t) - 5
    if (over < best.over) best = { x: l.x * t, z: l.z * t, over, r: 5 }
  }
  if (best.over > 0) {
    const k = best.r / (best.over + best.r)
    const dx = (x - best.x) * (k - 1)
    const dz = (z - best.z) * (k - 1)
    c.target.x += dx
    c.target.z += dz
    c.object.position.x += dx
    c.object.position.z += dz
  }
  c.target.y = 0
}

// Moving the map with a finger or the mouse. The controls connect themselves again whenever `onChange` is another
// function. With a finger on the screen they then never hear that it was lifted, and the map stays stuck, so the
// function must stay the same one for as long as the island is there.
function Controls({ controls, open, calm }) {
  const lands = useRef(open)
  lands.current = open
  const near = useRef((e) => keepNear(lands.current)(e)).current
  const el = useThree((s) => s.events.connected ?? s.gl.domElement)
  // A browser can also lose the end of a touch itself (Safari does when the touched thing goes away). When the
  // next first finger comes down, fingers that are still counted are taken back.
  useEffect(() => {
    const down = new Set()
    const release = el.releasePointerCapture
    el.releasePointerCapture = (id) => el.hasPointerCapture(id) && release.call(el, id) // it throws for a finger that is gone
    const press = (e) => {
      if (e.isPrimary)
        for (const id of [...down]) {
          down.delete(id)
          el.dispatchEvent(new PointerEvent('pointercancel', { pointerId: id, pointerType: e.pointerType }))
        }
      down.add(e.pointerId)
    }
    const lift = (e) => down.delete(e.pointerId)
    el.addEventListener('pointerdown', press, true)
    window.addEventListener('pointerup', lift, true)
    window.addEventListener('pointercancel', lift, true)
    return () => {
      delete el.releasePointerCapture
      el.removeEventListener('pointerdown', press, true)
      window.removeEventListener('pointerup', lift, true)
      window.removeEventListener('pointercancel', lift, true)
    }
  }, [el])
  return <MapControls ref={controls} makeDefault enableDamping dampingFactor={0.08} minDistance={calm ? 4.5 : 1} maxDistance={open.length > 1 ? 58 : 46} minPolarAngle={0.35} maxPolarAngle={1.2} onChange={near} touches={TOUCHES} />
}
const TOUCHES = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE }

// A device short of memory (or a phone that was put away) can take the picture away from the page: it freezes.
// `onLost` then starts the 3D world anew, as soon as somebody looks at it.
function Watch({ onLost }) {
  const gl = useThree((s) => s.gl)
  const lost = useRef(onLost)
  lost.current = onLost
  useEffect(() => {
    const canvas = gl.domElement
    let timer = 0
    const again = () => {
      clearTimeout(timer)
      if (!document.hidden && gl.getContext().isContextLost()) timer = setTimeout(() => lost.current(), 400)
    }
    canvas.addEventListener('webglcontextlost', again)
    document.addEventListener('visibilitychange', again)
    window.addEventListener('pageshow', again)
    return () => {
      clearTimeout(timer)
      canvas.removeEventListener('webglcontextlost', again)
      document.removeEventListener('visibilitychange', again)
      window.removeEventListener('pageshow', again)
    }
  }, [gl])
  return null
}

// Frames per second and what is drawn, for the measuring scripts.
function Meter() {
  const seen = useRef({ n: 0, from: performance.now() })
  const gl = useThree((s) => s.gl)
  useFrame(() => {
    const s = seen.current
    s.n += 1
    const now = performance.now()
    if (now - s.from > 1000) {
      window.__island = { fps: Math.round((s.n * 1000) / (now - s.from)), calls: gl.info.render.calls, triangles: gl.info.render.triangles, programs: gl.info.programs.length, level: quality.level, dpr: gl.getPixelRatio() }
      window.__quality = quality
      seen.current = { n: 0, from: now }
    }
  })
  return null
}

function Sign({ plot, lift: top, step, stage, level, icon, name, wish, active, onTap }) {
  const t = useT()
  const lift = step === 0 ? 1 : stage < 2 ? 1.35 : stage < ROOF ? 2.25 : top * (level ? GROWN[level] / GROWN[3] : 1)
  return (
    <Html position={[plot.x, heightAt(plot.x, plot.z) + lift, plot.z]} center zIndexRange={[20, 0]}>
      <button type="button" className={`plot-sign ${step === 4 ? '' : 'is-empty'} ${active ? 'is-active' : ''}`} onClick={onTap}>
        <span aria-hidden="true">{step === 4 ? icon : '🔨'}</span> {name}
        {stage > 0 && <span className="sign-level">{stage < PARTS.length ? `${stage}/${PARTS.length}` : '★'}</span>}
        {wish && (
          <span className="sign-wish" role="img" aria-label={t('has a wish')}>
            !
          </span>
        )}
      </button>
    </Html>
  )
}

// The three mini games have a sign of their own colour.
const GAME_SIGNS = [
  { id: 'dive', at: { ...pierSpot().sign, y: 1.5 } },
  { id: 'falling', at: { ...beachSpot().pile, y: 1.35 } },
  { id: 'memory', at: { x: TABLE.x + 0.5, z: TABLE.z, y: 2 } },
]

// Where the light of the evening falls: below the head of a street lamp and in front of a door.
const underLamp = (x, z, turn, s) => ({ x: x + Math.cos(turn) * LAMP_HEAD * s, z: z - Math.sin(turn) * LAMP_HEAD * s, r: 1.25 })
const atDoor = (p) => ({ x: p.x + Math.sin(p.turn) * (1.15 + (p.front ?? 0)), z: p.z + Math.cos(p.turn) * (1.15 + (p.front ?? 0)), r: 1.1 })
const LAMP_HEAD = -0.3

// A tap on a sign is not a tap on what lies behind it in the scene.
const onlyCanvas = (store) => {
  const base = pointerEvents(store)
  let onSign = false
  return {
    ...base,
    compute: (event, state, previous) => {
      onSign = event.target !== state.gl.domElement
      base.compute(event, state, previous)
    },
    filter: (hits) => (onSign ? [] : hits),
  }
}

const HERO_WAY = [[0.55, -2.7], [0.15, -1.35]] // from the door of the home to the well
const BLOOMS = ['flowers', 'sunflower', 'plant'] // butterflies come to these
const QUIET = { mood: 'idle', say: null, at: -9999, n: 0 }
const WISHING = { current: { talking: true } }

// `open` lists the lands without mist, `look` ({ id, n }) sends the camera to one of them.
// `visit` is the id of the plot (or 'castle') where a lesson, story or scene is going on, or null for the view
// of the whole island. `flags` holds the ids of the plots whose exam was passed.
// `week` is the special week of the trading boat (week.js).
// `places` holds the level of the place of every mini game: 0 is not repaired yet, 2 and 3 are improved.
// `hungry` are the animals that did not eat today, `joy` ({ id, at }) the one that has just got a bite.
// `game` is the mini game that is open ('dive', 'falling', 'memory'), `under` tells that the dive is below
// the water, and `scene` holds what the game shows. `stage` is how grown Pip is.
// `wild` is what grows wild (wild.js), `cleared` the places where something has just gone.
// `decor` holds the decorations on the island. `placing` ({ kind, x, z, turn, fits }) is the one being placed:
// the signs go away and a tap on the ground (`onSpot`) says where it should stand. `aim` is filled with a
// function that gives the middle of the view.
// `hero` is the look of the explorer's character (look.js); it stands at the plot `heroAt`, or strolls at home.
// `moment` is what Pip and the resident react to: { mood, say, at, n }.
// `guest` is the name of the owner while the island of somebody else is visited; only names of things are left then.
export default function IslandWorld({ guest, plots, open, look, onMist, active, visit, flags, game, under, scene, stage, moment, places, week, onWeek, onPlot, onGame, onPip, onSlot, paused, ready, onReady, decor, onDecor, hungry, joy, onFeed, wild, cleared, onWild, placing, onSpot, aim, alwaysDay, hero, heroAt, onHero, onLost }) {
  const t = useT()
  const controls = useRef()
  const visited = visit ? [...PLOTS, CASTLE, HOME].find((p) => p.id === visit) : null
  // Buildings that would stand between the camera and a lesson step aside.
  const shown = (p) => !visited || !hides(p, visited)
  const spot = visited && visitSpot(visited)
  const host = visit && (plots.find((p) => p.id === visit)?.resident ?? (visit === 'castle' ? 'Knight' : null))
  const calm = !visit && !game
  const by = calm && heroAt && plotById(heroAt)
  const standing = visited && !game ? { ...spot.hero, turn: spot.turn } : by ? { ...visitSpot(by).pip, turn: by.turn } : null
  // Who has a wish waits at the door; the same person does not stroll around at that time.
  const asking = plots.filter((p) => p.wish).map((p) => ({ ...p, at: visitSpot(plotById(p.id)) }))
  const signs = ready && calm && !placing
  // The sea below the pier is made ready together with the island; after the pier was repaired, a moment later.
  const [deep, setDeep] = useState(!!places.dive)
  useEffect(() => {
    if (deep || !ready || !calm || !places.dive || guest) return
    const timer = setTimeout(() => setDeep(true), 1500)
    return () => clearTimeout(timer)
  }, [deep, ready, calm, !places.dive, guest])
  aim.current = () => controls.current?.target ?? { x: 0, z: 0 }
  const pools = [
    ...PROPS.filter(([name]) => name === 'streetlight').map(([, x, z, turn, s]) => underLamp(x, z, turn, s)),
    ...decor.filter((d) => d.kind === 'lamp').map((d) => underLamp(d.x, d.z, d.turn, 1.15)),
    ...decor.filter((d) => d.kind === 'campfire').map((d) => ({ x: d.x, z: d.z, r: 1.5 })),
    ...[HOME, CASTLE, ...plots.filter((p) => p.stage >= ROOF).map((p) => plotById(p.id))].filter(shown).map((p) => atDoor(p)),
  ]
  // The lawn is bare below the wild plants: whatever blooms there was planted by the explorer.
  const nature = plants()
  const blooming = useMemo(() => decor.filter((d) => BLOOMS.includes(d.kind)), [decor])
  return (
    <Canvas events={onlyCanvas} onCreated={({ gl }) => (gl.localClippingEnabled = true)} frameloop={paused ? 'never' : 'always'} flat shadows="percentage" dpr={[1, 1.75]} camera={{ fov: 38, near: 0.5, far: 120, position: [8, 20, 26] }} gl={{ antialias: true, powerPreference: 'high-performance' }}>
      <color attach="background" args={[SKY]} />
      <PerformanceAdapter />
      <Daylight always={alwaysDay} under={under} />
      <Lights />
      <Suspense fallback={null}>
        <SkyLight />
        <Film under={under} />
        <Ready onReady={onReady} />
        {(game === 'dive' || deep) && <Undersea scene={scene} stage={stage} moment={moment} shown={under} place={places.dive || 1} />}
        <group visible={!under}>
        <SkyDome />
        <Ground onTap={placing && onSpot} />
        <Sea onTap={placing && onSpot} />
        <Decorations items={decor} busy={!calm} joy={joy} hidden={(d) => inTheWay(d, visited, game)} onTap={calm && !placing ? onDecor : null} />
        <WildThings chosen={active?.startsWith('wild-') ? active.slice(5) : null} items={wild} cleared={cleared} hidden={(w) => inTheWay(w, visited, game)} onTap={calm && !placing ? onWild : null} />
        {placing && <Ghost key={placing.kind} {...placing} r={decorKind(placing.kind).r} />}
        {['tree_single_A', 'tree_single_B', 'rock_single_C', 'palm'].map((k) => (
          <ModelCopies key={k} name={k} items={nature[k]} />
        ))}
        {[...BIG, ...PROPS].map(([name, x, z, turn, s], i) => (
          <Model key={i} visible={shown({ x, z })} name={name} grassy={i < BIG.length} position={[x, heightAt(x, z) - (i < BIG.length ? 0.03 : 0), z]} rotation-y={turn} scale={s} />
        ))}
        {isWinter() && <Winter />}
        <Model name="well" visible={shown({ x: 0, z: 0 })} position={[0, heightAt(0, 0), 0]} rotation-y={0.4} scale={1.15} />
        {BENCHES.map((b) => (
          <Bench key={b.x} {...b} />
        ))}
        <Pier broken={!places.dive} />
        <BetterPier level={places.dive} visible={calm || game === 'dive'} />
        <BetterTable level={places.memory} visible={calm} />
        {game !== 'falling' && <BeachPile broken={!places.falling} />}
        <Model name="wreck" visible={game !== 'dive'} position={[WRECK.x, 0.02, WRECK.z]} rotation-y={WRECK.turn} scale={1.12} />
        {week && <Merchant key={week.id} state={week} visible={calm} onTap={calm && !placing ? onWeek : null} />}
        <Model name="arch" position={[ARCH.x, -0.1, ARCH.z]} rotation-y={ARCH.turn} scale={1.05} />
        <Motes kind="spray" at={SPRAY} />
        <Motes kind="smoke" at={CHIMNEY} />
        {!isWinter() && <Butterflies around={blooming} />}
        {!isWinter() && <Fireflies around={nature.flower} />}
        <Pools items={pools} />
        <Supplies plots={plots.filter((p) => shown(plotById(p.id)))} />
        <group visible={shown(HOME)}>
          <Building model="home_A" scale={1.75} plot={HOME} onTap={() => onPlot('home')} />
        </group>
        {plots.map(({ id, model, fit, stage, level }) => {
          const plot = plotById(id)
          return (
            <group key={`${guest ?? ''}/${id}`} visible={shown(plot)}>
              <Building model={model} fit={fit} stage={stage} scale={GROWN[level ?? 1]} plot={plot} onTap={() => onPlot(id)} />
              {stage > ROOF && <Extras plot={plot} level={level} />}
            </group>
          )
        })}
        <group visible={shown(CASTLE)}>
          <Building model="castle" scale={1.12} plot={CASTLE} onTap={() => onPlot('castle')} />
        </group>
        {LANDS.map((l) => (
          <group key={l.id} visible={calm || !shown(l)}>
            <Mist land={l} open={open.includes(l.id)} onTap={() => calm && onMist(l.id)} />
          </group>
        ))}
        {PLOTS.filter((p) => flags.includes(p.id) && shown(p) && game !== 'memory').map((p) => {
          const { x, z } = visitSpot(p).flag
          return <Model key={p.id} name="flag" position={[x, heightAt(x, z), z]} rotation-y={p.turn + 1.4} scale={4.2} />
        })}
        {calm &&
          asking.map(({ id, resident, at }) => (
            <group
              key={id}
              onClick={(e) => {
                if (e.delta > 8 || placing) return
                e.stopPropagation()
                onPlot(id)
              }}
            >
              <Resident name={resident} at={at.resident} turn={at.turn} moment={QUIET} scene={WISHING} />
            </group>
          ))}
        {ROUTES.filter(([name]) => name !== host && !(calm && asking.some((p) => p.resident === name))).map(([name, route, start]) => (
          <Walker key={name} name={name} route={route} start={start} />
        ))}
        {hero && !game && <Hero look={hero} at={standing} route={HERO_WAY} moment={moment} onTap={calm && !placing ? onHero : null} />}
        {host && <Resident key={visit} name={host} at={spot.resident} turn={spot.turn} moment={moment} scene={scene} />}
        {host && <Talk key={`talk-${visit}`} spot={spot} onSlot={onSlot} />}
        <Games game={game} calm={calm} level={places.falling} scene={scene} onSlot={onSlot} onGame={(id) => calm && onGame(id)} />
        <IslandPip spot={spot} game={game} stage={stage} onTap={onPip} moment={moment}>
          {!calm && !under && moment.say && (
            <Html position={[0.1, 1.12, 0]} center zIndexRange={[20, 0]}>
              <p className="island-say" key={moment.n} role="status">
                {moment.say}
              </p>
            </Html>
          )}
        </IslandPip>
        <Clouds />
        </group>
      </Suspense>
      {signs && plots.map((p) => <Sign key={p.id} {...p} plot={plotById(p.id)} active={active === p.id} onTap={() => onPlot(p.id)} />)}
      {signs && <Sign plot={HOME} lift={1.9} step={4} icon="🏠" name={guest ?? t('Your home')} active={active === 'home'} onTap={() => onPlot('home')} />}
      {signs && !hero && !guest && <Sign plot={{ x: 0.6, z: -2.4 }} lift={0.8} step={4} icon="✨" name={t('Create your character')} onTap={onHero} />}
      {signs && <Sign plot={CASTLE} lift={3.3} step={4} icon="🏰" name={t('Castle')} active={active === 'castle'} onTap={() => onPlot('castle')} />}
      {signs &&
        !guest &&
        LANDS.filter((l) => !open.includes(l.id)).map((l) => (
          <Html key={l.id} position={[l.x * 0.88, 2.6, l.z * 0.88]} center zIndexRange={[19, 0]}>
            <button type="button" className="plot-sign is-mist" onClick={() => onMist(l.id)}>
              <span aria-hidden="true">☁️</span> {t(LAND_NAMES[l.id])}
            </button>
          </Html>
        ))}
      {signs &&
        !placing &&
        hungry.filter((d) => ![`meal-${d.id}`, `name-${d.id}`].includes(active)).map((d) => (
          <Html key={d.id} position={[d.x, heightAt(d.x, d.z) + (d.kind === 'pony' ? 1.1 : 0.75) * [0.6, 0.8, 1][d.stage] + 0.15, d.z]} center zIndexRange={[18, 0]}>
            <button type="button" className="pet-sign" aria-label={t('Feed it: {name}', { name: d.name ?? (t.lang === 'tr' ? decorKind(d.kind).tr : decorKind(d.kind).en) })} onClick={() => onFeed(d.id)}>
              {FOOD[d.kind]}
            </button>
          </Html>
        ))}
      {signs && week && (
        <Html position={[MERCHANT.x, 2.65, MERCHANT.z]} center zIndexRange={[20, 0]}>
          <button type="button" className={`plot-sign is-week ${active === 'week' ? 'is-active' : ''}`} onClick={onWeek}>
            <span aria-hidden="true">⛵</span> {t(week.theme.name)}
            <span className="sign-level">{week.won ? '✓' : `${week.tasks.filter((x) => x.done).length}/3`}</span>
          </button>
        </Html>
      )}
      {signs &&
        !guest &&
        GAME_SIGNS.map(({ id, at }) => (
          <Html key={id} position={[at.x, at.y, at.z]} center zIndexRange={[20, 0]}>
            <button type="button" className="plot-sign is-game" onClick={() => onGame(id)}>
              <span aria-hidden="true">{places[id] ? GAME_ICONS[id] : '🔧'}</span> {t(GAME_NAMES[id])}
              {places[id] > 1 && <span className="sign-level">{'★'.repeat(places[id])}</span>}
            </button>
          </Html>
        ))}
      <Controls controls={controls} open={open} calm={calm} />
      <Watch onLost={onLost} />
      <Camera controls={controls} visit={visited} game={game} under={under} scene={scene} look={look} wide={open.length > 1} />
      <Meter />
    </Canvas>
  )
}

// Room for the words of the resident, above the head. A story or a scene draws its line into it.
function Talk({ spot, onSlot }) {
  const at = { x: spot.resident.x * 0.75 + spot.pip.x * 0.25, z: spot.resident.z * 0.75 + spot.pip.z * 0.25 }
  return (
    <Html position={[at.x, heightAt(at.x, at.z) + 1.12, at.z]} center zIndexRange={[20, 0]}>
      <div className="talk-slot" ref={onSlot} />
    </Html>
  )
}

// The picnic table and the beach. Their size depends on the shape of the screen.
function Games({ game, calm, level, scene, onSlot, onGame }) {
  const { width, height } = useThree((s) => s.size)
  const view = useMemo(() => tableView(width, height), [width, height])
  return (
    <>
      <PicnicTable view={view} playing={game === 'memory'} onSlot={onSlot} onTap={() => onGame('memory')} />
      <TableBenches view={view} />
      <BetterBeach level={level} spot={beachSpot(game === 'falling' && width < height)} visible={calm || game === 'falling'} />
      {game === 'falling' && <Crates scene={scene} spot={beachSpot(width < height)} onLabel={onSlot} />}
    </>
  )
}

// Pip stands where something happens: at the building, on the beach, on the end of the table.
function IslandPip({ spot, game, ...props }) {
  const { width, height } = useThree((s) => s.size)
  if (game === 'memory') {
    const { d } = tableView(width, height)
    return <Pip3D key="table" {...props} position={[TABLE.x, heightAt(TABLE.x, TABLE.z) + TABLE.height, TABLE.z - d / 2 - 0.16]} lean={0.75} size={0.4} />
  }
  const beach = game === 'falling' ? beachSpot(width < height) : null
  const at = spot?.pip ?? beach?.pip ?? { x: 1.05, z: -3.3 }
  return <Pip3D key={spot ? 'door' : beach ? 'beach' : 'home'} {...props} position={[at.x, heightAt(at.x, at.z), at.z]} turn={spot ? spot.turn - 0.15 : beach ? beach.turn + 0.2 : 0} />
}

// Draws with fewer pixels when the device cannot keep up, and leaves out the costly parts of the look.
function PerformanceAdapter() {
  const setDpr = useThree((s) => s.setDpr)
  const top = Math.min(window.devicePixelRatio, 1.75)
  const change = ({ factor }) => {
    setDpr(Math.max(0.8, Math.round((0.8 + (top - 0.8) * factor) * 10) / 10))
    quality.level = Math.min(quality.level, factor > 0.75 ? 2 : factor > 0.35 ? 1 : 0)
  }
  return <PerformanceMonitor bounds={() => [40, 58]} onChange={change} factor={1} />
}

function Ready({ onReady }) {
  useEffect(() => {
    onReady()
  }, [])
  return null
}
