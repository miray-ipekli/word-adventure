// The island: the home of the game. Lessons, stories, scenes, exams and mini games all take place in the
// 3D world, which stays loaded behind them. A device that cannot draw it gets the same game with a plain
// list of places (FlatIsland) and the drawn scenes of the games.
import { Component, useEffect, useMemo, useRef, useState } from 'react'
import { PipProgress, stageLabel } from '../components/Companion.jsx'
import FallingWords from '../components/FallingWords.jsx'
import FamilyQuest from '../components/FamilyQuest.jsx'
import MemoryGame from '../components/MemoryGame.jsx'
import { Avatar, LangSwitch } from '../components/Pickers.jsx'
import RolePlay from '../components/RolePlay.jsx'
import Session from '../components/Session.jsx'
import StagePath from '../components/StagePath.jsx'
import StoryTower from '../components/StoryTower.jsx'
import TreasureDive from '../components/TreasureDive.jsx'
import { CUSTOM_TOPIC, topicById, TOPICS } from '../data/topics.js'
import { weekStatus } from '../lib/family.js'
import { canPlay, gameWords, rewardsLeft } from '../lib/games.js'
import { langOf, useT } from '../lib/i18n.js'
import { buildExam, CASTLE_STARS, chestProgress, islandState, passMark, TOWER_STAGE } from '../lib/islands.js'
import { buyDecor, DECOR_GROUPS, decorKind, fullShelves, givePrizes, moveDecor, PRIZES, standing, stored, storeDecor } from '../lib/decor.js'
import { popElement } from '../lib/juice.js'
import { MASCOT_NAME, mascotStage, strongCount } from '../lib/mascot.js'
import { canPlayMemory } from '../lib/memory.js'
import { liveStreak, rankInfo, todayKey, todayXp, totalXp } from '../lib/progress.js'
import { RESIDENTS, settle, wishesOf, withWishes } from '../lib/residents.js'
import { play } from '../lib/sound.js'
import { caps, speak } from '../lib/speech.js'
import { activeWords, buildSession, dueCount, levelName, nextDueAt, nextLevel, starredWords, trickyWords } from '../lib/srs.js'
import { buildOn, coinsOf, giftOf, growSteps, growth, hasFlag, isBuilt, layout, nextPrice, openRegions, PARTS, raise, REGIONS, ROOF, STEP_COINS, stepOf, XP_PER_COIN, TASK_COINS } from '../lib/village.js'
import { BUILDINGS, LAND_NAMES } from './buildings.js'
import FlatIsland from './FlatIsland.jsx'
import IslandWorld from './IslandWorld.jsx'
import Wardrobe from '../components/Wardrobe.jsx'
import { buyPiece, earned, earnPieces, goalOf, missingParts, nameOf, newPieces, nextGoal, owns, PRICED } from '../lib/wardrobe.js'
import { lookOf, tabOf, wearing } from '../lib/look.js'
import { canPlace, freeSpot } from './placing.js'
import { plotById } from './terrain.js'
import { DecorCard, PlaceBar, Shop } from './Shop.jsx'
import { clearWild, foundBelow, growWild, WILD_HOURS, wildKind, wildOf } from './wild.js'
import { Pay, WildCard } from './Wild.jsx'
import { feed, FOOD, hungryPets, isPet, namePet, petName, petStage } from '../lib/pets.js'
import { callPet, MealCard, NameCard, PetState } from './Pets.jsx'
import { settleWeek, themeOf, prizeOf, weekState } from '../lib/week.js'
import { WeekCard, WeekRow, WeekWon } from './Week.jsx'
import { visited } from '../lib/visit.js'
import { guestPlots, PresentsCard, Visit, VisitList } from './Visit.jsx'
import { improve, isRepaired, levelOf, repair, REPAIRS, UPGRADES } from '../lib/places.js'
import { MORE_ROUNDS, mostPairs } from '../lib/memory.js'
import { GAME_ICONS, GAME_NAMES } from './FlatIsland.jsx'
import { GAME_SPOTS } from './terrain.js'
import { GiftCard, PresentCard, WishBox, WishRows } from './Wishes.jsx'
import './island.css'

const SAY_MS = 3200

// Which earned clothes this browser has already told about.
const toldKey = (id) => `word-adventure.told.${id}`
function readTold(id) {
  try {
    return JSON.parse(localStorage.getItem(toldKey(id)) ?? '[]')
  } catch {
    return []
  }
}
function saveTold(id, parts) {
  try {
    localStorage.setItem(toldKey(id), JSON.stringify(parts))
  } catch {
    // told again next time
  }
}
// `stage` is the step of the building (village.js), `level` how large the finished house is.
const staged = (stage) => ({ stage, level: Math.max(1, stage - ROOF + 1) })
const GAMES = { dive: TreasureDive, falling: FallingWords, memory: MemoryGame }
const BROKEN = {
  memory: 'The picnic table waits for company. Put up your first building, then you can play cards here.',
  falling: 'The storm left a mess on the beach. Tidy it up, and you can catch the falling crates here.',
  dive: 'The pier is broken. Repair it, and you can dive for treasure from here.',
}
// What a better place brings to its game.
const BETTER = {
  dive2: 'Lanterns light up the pier. You dive deeper, and a sunken ship with 10 extra treasure waits at 80 meters.',
  dive3: 'A diving hut stands next to the pier. You dive down to the glowing deep sea, where a giant pearl brings 20 extra treasure.',
  falling2: 'Flags fly over the beach. Every fifth crate is golden and counts twice.',
  falling3: 'A crane helps on the beach. Every tenth crate is a treasure crate and counts five times.',
  memory2: 'Lights shine above the table. There is a fourth round with 10 pairs.',
  memory3: 'A striped roof keeps the sun away. There is a fifth round with 12 pairs.',
}

const SCENES = { story: StoryTower, roleplay: RolePlay }
const NOTHING = []
const DIP = 1350 // the flight to the pier, before the camera goes under water
const SPLASH = 260 // the splash covers the screen after this
const SYNC_LABEL = { saved: 'Saved', saving: 'Saving…', offline: 'Offline · will sync', gone: 'Not saved · sign in again' }

function canDraw() {
  try {
    return !!document.createElement('canvas').getContext('webgl2')
  } catch {
    return false
  }
}

// When the 3D world fails (no graphics, or the models did not arrive), the plain island takes over.
class Guard extends Component {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch() {
    this.props.onFail()
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

export const Coins = ({ n }) => {
  const t = useT()
  return (
    <span className="coins">
      <span className="coin" aria-hidden="true" />
      <span className="tabular">{n}</span>
      <span>{t('coins')}</span>
    </span>
  )
}

export function Card({ title, onClose, children, className = '' }) {
  const t = useT()
  return (
    <section className={`island-card in-world ${className}`} aria-live="polite">
      {onClose && (
        <button type="button" className="island-close" aria-label={t('Close')} onClick={onClose}>
          ✕
        </button>
      )}
      <h2>{title}</h2>
      {children}
    </section>
  )
}

const Bar = ({ value }) => (
  <span className="island-bar" aria-hidden="true">
    <span style={{ width: `${Math.min(1, Math.max(0, value)) * 100}%` }} />
  </span>
)

function formatWait(ms, t) {
  const min = Math.ceil(ms / 60000)
  if (min < 60) return t('{n} min', { n: min })
  const h = Math.round(min / 60)
  if (h < 24) return t('{n} h', { n: h })
  return t('{n} days', { n: Math.round(h / 24) })
}

export default function Island({ profile, update, actions, paused, wish, onWishDone, sound, music, sync, family, familyWon, onFamilySeen, presents, onPresentsSeen, onMark, onFinishGame, onDid, onOpen, onPlaying, onLevelUp, onLang, onSwitch }) {
  const t = useT()
  const openScreen = (name, filter) => {
    setActive(null)
    onOpen(name, filter)
  }
  const [flat, setFlat] = useState(() => !canDraw())
  const [active, setActive] = useState(() => (Object.keys(layout({ village: profile.village })).length ? null : 'welcome'))
  const [choice, setChoice] = useState(null) // the topic picked for an empty plot
  const [why, setWhy] = useState(null) // the topic whose exam is still closed
  const [look, setLook] = useState(null) // the land the camera flies to
  const [trying, setTrying] = useState(null) // the piece the wardrobe opens with
  const [heroAt, setHeroAt] = useState(null) // the building where the explorer worked last
  const [news, setNews] = useState(null) // what the last game brought: coins, grown buildings
  const [run, setRun] = useState(null)
  const [moment, setMoment] = useState({ mood: 'idle', say: null, at: -9999, n: 0 })
  const [ready, setReady] = useState(false)
  const [under, setUnder] = useState(false)
  const [lost, setLost] = useState([]) // when the picture of the 3D world was lost
  const [splash, setSplash] = useState(0)
  const [slot, setSlot] = useState(null) // where the 3D world lets a game draw its cards or its word
  const [placing, setPlacing] = useState(null) // the decoration in hand: { id, kind, isNew, x, z, turn }
  const [cleared, setCleared] = useState([]) // the places that were cleared just now
  const [minute, setMinute] = useState(0)
  const [guest, setGuest] = useState(null) // the island that is visited: { id, name, avatar, color, view }
  const [seen, setSeen] = useState(null) // what was tapped there
  const aim = useRef(null)
  const purse = useRef(null)
  const scene = useRef({ depth: 0, at: 0, crate: null, caught: 0 })
  const timers = useRef([])
  const sayTimer = useRef(null)
  const newsTimer = useRef(null)
  useEffect(
    () => () => {
      timers.current.forEach(clearTimeout)
      clearTimeout(sayTimer.current)
      clearTimeout(newsTimer.current)
    },
    [],
  )
  useEffect(() => onPlaying(run && { screen: run.game ?? (SCENES[run.kind] ? run.kind : 'session'), mode: run.kind }), [run])
  useEffect(() => {
    if (familyWon && !run) setActive('family')
  }, [familyWon, !run])

  const later = (ms, fn) => timers.current.push(setTimeout(fn, ms)) && timers.current.at(-1)
  const tell = (what) => {
    setNews(what)
    clearTimeout(newsTimer.current)
    newsTimer.current = setTimeout(() => setNews(null), 8000)
  }
  const react = (mood, say = null) => {
    setMoment((m) => ({ mood, say, at: performance.now(), n: m.n + 1 }))
    clearTimeout(sayTimer.current)
    if (say) sayTimer.current = setTimeout(() => setMoment((m) => ({ ...m, say: null })), SAY_MS)
  }
  const world = flat ? undefined : { react, scene, slot }
  const close = () => setActive(null)

  // ---- What stands on the island ----
  const stage = mascotStage(strongCount(profile))
  const coins = coinsOf(profile)
  const price = nextPrice(profile)
  const places = layout(profile)
  // A new land shows itself when the building that opens it is finished.
  const opened = openRegions(profile)
  const shownLands = useRef(opened)
  if (!run) shownLands.current = opened
  const open = shownLands.current
  const now = REGIONS.filter((r) => open.includes(r.id)).flatMap((r) =>
    r.plots.map((id) => {
      const topic = places[id]
      return topic ? { id, topic, ...BUILDINGS[topic], name: t(BUILDINGS[topic].name), step: 4, ...growth(profile, topic), ...staged(stepOf(profile, topic)) } : { id, step: 0, stage: 0, name: t('Empty plot') }
    }),
  )
  const seenLands = useRef(open.length)
  useEffect(() => {
    if (open.length > seenLands.current) {
      const id = open.at(-1)
      later(500, () => setLook({ id }))
      tell({ coins: 0, grown: [], won: [], land: id })
    }
    seenLands.current = open.length
  }, [open.length])
  // Nothing on the island changes behind an open lesson: buildings grow when the explorer comes back.
  const before = useRef(null)
  if (!run || !before.current) before.current = now
  const plots = run ? before.current : now
  const flags = now.filter((p) => p.topic && hasFlag(profile, p.topic)).map((p) => p.id)
  const built = now.filter((p) => p.step === 4)
  // ---- What the residents wish for today ----
  const day = todayKey()
  const wishes = wishesOf(profile, day)
  const wished = Object.fromEntries(wishes.filter((w) => !w.done).map((w) => [w.topic, w]))
  useEffect(() => {
    if (!run && !placing) update((p) => withWishes(p, { day, world: !flat }))
  }, [day, Object.keys(places).length, flat, !run && !placing])
  // ---- The special week ----
  const week = weekState(profile, day)
  const [weekWon, setWeekWon] = useState(null) // the card of its present is still to be shown
  // Pays for what was fulfilled; returns what to tell about it.
  const thank = () => {
    const { profile: next, thanks, gifts } = settle(profile, { day })
    const { tasks, won } = settleWeek(profile, { day })
    const paid = coinsOf(growSteps(profile)) - coins + tasks * TASK_COINS // steps that came with learned words, and tasks of the week
    if (next === profile && !paid) return { extra: 0, happy: [], tasks: 0 }
    update((p) => growSteps(settleWeek(settle(p, { day }).profile, { day }).profile))
    if (gifts.length) later(1200, () => setActive(`gift-${gifts[0]}`))
    if (won) setWeekWon(won)
    return { tasks, extra: thanks.reduce((sum, w) => sum + w.coins, paid), happy: thanks.map((w) => RESIDENTS[w.topic].name) }
  }
  const plot = plots.find((p) => p.id === active)
  const topicsLeft = TOPICS.filter((x) => !isBuilt(profile, x.id)).map((x) => x.id)

  // Back on the island: tell what was earned.
  const start = useRef(null)
  useEffect(() => {
    if (run) {
      start.current ??= { coins, stages: Object.fromEntries(now.map((p) => [p.id, p.stage])), flags }
      setNews(null)
      return
    }
    if (!start.current) return
    const was = start.current
    start.current = null
    const { extra, happy, tasks } = thank()
    const risen = built.filter((p) => p.stage > was.stages[p.id])
    const grown = risen.map((p) => ({ name: p.name, part: t(PARTS[p.stage - 1]) }))
    if (risen.length && !flat) later(60, () => setLook({ at: plotById(risen[0].id) }))
    const won = now.filter((p) => flags.includes(p.id) && !was.flags.includes(p.id)).map((p) => p.name)
    if (coins + extra <= was.coins && !grown.length && !won.length) return
    tell({ coins: coins + extra - was.coins, grown, won, happy, tasks })
    later(900, () => {
      play(grown.length ? 'fanfare' : 'coin')
      popElement(purse.current)
    })
    if (grown.length) later(flat ? 0 : 4200, () => react('cheer'))
    else if (won.length || happy.length) react('cheer')
  }, [run])
  // Without a game before it: something was put up, or another device did it.
  const cheerFor = (extra, happy, tasks) => {
    if (!happy.length && !tasks) return
    tell({ coins: extra, grown: [], won: [], happy, tasks })
    later(600, () => {
      play('coin')
      popElement(purse.current)
      react('cheer')
    })
  }
  const waiting = settle(profile, { day }).profile !== profile || settleWeek(profile, { day }).tasks > 0
  useEffect(() => {
    if (waiting && !run && !placing && !guest && !start.current) {
      const { extra, happy, tasks } = thank()
      cheerFor(extra, happy, tasks)
    }
  }, [waiting, !placing, !guest])

  // ---- New clothes that were earned ----
  // The piece is saved at once; the news about it comes back until it was on the screen for a while.
  const quiet = (ready || flat) && !run && !placing && !guest
  const fresh = earned(profile)
  useEffect(() => {
    if (quiet && fresh.length) update((p) => earnPieces(p))
  }, [fresh.join(), quiet])

  // ---- A shelf of the shop is complete ----
  const full = fullShelves(profile)
  const [prizes, setPrizes] = useState([]) // their cards are still to be shown
  useEffect(() => {
    if (!quiet || !full.length) return
    update((p) => givePrizes(p))
    setPrizes((list) => [...new Set([...list, ...full])])
  }, [full.join(), quiet])
  useEffect(() => {
    if (!quiet || !prizes.length || (active && !active.startsWith('placed-'))) return
    const show = setTimeout(() => {
      setActive(`prize-${prizes[0]}`)
      setPrizes((list) => list.slice(1))
      play('fanfare')
      react('cheer')
    }, 1200)
    return () => clearTimeout(show)
  }, [prizes.join(), quiet, active])

  useEffect(() => {
    if (!quiet || !weekWon || prizes.length || active) return
    const show = setTimeout(() => {
      setActive(`won-${weekWon}`)
      setWeekWon(null)
      play('fanfare')
      react('cheer')
    }, 1600)
    return () => clearTimeout(show)
  }, [weekWon, quiet, prizes.length, active])

  // ---- Visits ----
  useEffect(() => {
    if (!quiet || !presents.length || weekWon || prizes.length || active) return
    const show = setTimeout(() => {
      setActive('presents')
      play('fanfare')
      react('cheer')
      popElement(purse.current)
    }, 1400)
    return () => clearTimeout(show)
  }, [presents.length, quiet, weekWon, prizes.length, active])
  const travel = (to) => {
    play('tap')
    setActive(null)
    setSeen(null)
    setNews(null)
    setSplash((n) => n + 1)
    later(flat ? 0 : SPLASH, () => {
      setGuest(to)
      setHeroAt(null)
      setLook({})
    })
  }

  const [told, setTold] = useState(() => readTold(profile.id))
  const wear = newPieces(profile, told)
  const tellAll = () => {
    const all = [...new Set([...told, ...wear])]
    setTold(all)
    saveTold(profile.id, all)
  }
  useEffect(() => {
    if (!quiet || !wear.length) return
    const hail = setTimeout(() => {
      play('fanfare')
      react('cheer')
    }, 700)
    const seen = setTimeout(tellAll, 15000)
    return () => {
      clearTimeout(hail)
      clearTimeout(seen)
    }
  }, [wear.join(), quiet])
  const tryOn = (part) => {
    setTrying(part)
    tellAll()
    pick('wardrobe')
  }

  const build = (id, topic) => {
    if (!topic || price > coins) return
    update((p) => buildOn(p, topic, id))
    setChoice(null)
    popElement(purse.current)
    play('coin')
    setHeroAt(id)
    react('happy')
  }

  // ---- What grows wild ----
  const wild = useMemo(() => wildOf(profile, open), [profile.village?.wild, open.join()])
  useEffect(() => {
    const clock = setInterval(() => setMinute((n) => n + 1), 60_000)
    return () => clearInterval(clock)
  }, [])
  useEffect(() => {
    if (!quiet || flat) return
    const next = growWild(profile)
    if (next === profile) return
    update((p) => growWild(p))
    if (!profile.village.wild) {
      // a storm explains the wild plants to those who lived here before them
      if (built.length && !active) setActive('storm')
      return
    }
    const more = wildOf(next, open).length - wild.length
    if (more > 0) tell({ coins: 0, grown: [], won: [], wild: more })
  }, [quiet, flat, minute, profile.village?.wild])
  const clear = (w) => {
    const next = clearWild(profile, w.id)
    if (next === profile) return
    const found = foundBelow(profile, w)
    update((p) => clearWild(p, w.id))
    setActive(null)
    setCleared((list) => [...list.slice(-3), { ...w, at: Date.now() }])
    popElement(purse.current)
    play(found ? 'fanfare' : 'coin')
    if (sound.on) later(found ? 900 : 300, () => speak(wildKind(w.kind).en))
    react(found ? 'cheer' : 'happy')
    tell({ coins: 0, grown: [], won: [], gone: w, found })
  }

  const fix = (game) => {
    if (REPAIRS[game] > coins) return
    update((p) => repair(p, game))
    setCleared((list) => [...list.slice(-3), { id: `repair-${game}`, kind: 'repair', ...GAME_SPOTS[game], at: 0 }])
    setActive(`fixed-${game}`)
    popElement(purse.current)
    play('fanfare')
    react('cheer')
  }

  const better = (game) => {
    if (improve(profile, game) === profile) return
    update((p) => improve(p, game))
    setCleared((list) => [...list.slice(-3), { id: `better-${game}-${levelOf(profile, game)}`, kind: 'repair', ...GAME_SPOTS[game], at: 0 }])
    setActive(`improved-${game}`)
    popElement(purse.current)
    play('fanfare')
    react('cheer')
  }

  // ---- Decorations ----
  const decor = useMemo(() => standing(profile).map((d) => (isPet(d.kind) ? { ...d, stage: petStage(profile, d.id), name: petName(profile, d.id) } : d)), [profile.village?.decor, profile.village?.fed, profile.village?.pets])
  // ---- Animals ----
  const [joy, setJoy] = useState(null)
  const canFeed = canPlay(gameWords(profile))
  const waitingPets = new Set(hungryPets(profile, day).map((d) => d.id))
  const hungry = decor.filter((d) => waitingPets.has(d.id))
  const openMeal = (id) => {
    if (!canFeed) return pick('few-words')
    const d = decor.find((x) => x.id === id)
    setLook({ at: { x: d.x, z: d.z + 0.15 }, near: true })
    pick(`meal-${id}`)
  }
  const fed = (id) => {
    const d = decor.find((x) => x.id === id)
    update((p) => feed(p, id))
    setJoy({ id, at: performance.now() })
    setCleared((list) => [...list.slice(-3), { id: `fed-${id}-${day}`, kind: 'repair', x: d.x, z: d.z, at: 0 }])
    later(200, () => play(petStage(feed(profile, id), id) > d.stage ? 'fanfare' : 'coin'))
    popElement(purse.current)
  }
  const others = useMemo(() => (placing ? decor.filter((d) => d.id !== placing.id) : decor), [decor, placing?.id])
  const fits = !!placing && canPlace(placing.kind, placing.x, placing.z, { open, others: [...others, ...wild] })
  // Only something wild is in the way there.
  const overgrown = !!placing && !fits && canPlace(placing.kind, placing.x, placing.z, { open, others })
  // Takes a decoration in hand: a new one from the shop, or one that is moved or comes from the storage.
  const hold = (kind, old) => {
    const from = old?.out ? old : (cleared.findLast((c) => Date.now() - c.at < 60_000) ?? aim.current?.() ?? { x: 0, z: 0 }) // where room was made
    const spot = old?.out ? old : (freeSpot(kind, from.x, from.z, { open, others: [...decor, ...wild] }) ?? { x: from.x, z: from.z })
    setActive(null)
    setPlacing({ id: old?.id ?? Date.now().toString(36) + Math.random().toString(36).slice(2, 5), kind, stage: old ? petStage(profile, old.id) : 0, isNew: !old, arrives: !old?.out, x: spot.x, z: spot.z, turn: old?.turn ?? 0 })
    setLook({ at: { x: spot.x, z: spot.z } })
  }
  const putDown = () => {
    if (!fits) return
    const { id, kind, isNew, arrives } = placing
    update((p) => (isNew ? buyDecor(p, id, kind, placing) : moveDecor(p, id, placing)))
    setPlacing(null)
    setCleared([])
    play(isNew ? 'coin' : 'tap')
    if (isNew) {
      popElement(purse.current)
      react('cheer')
      setActive(`placed-${kind}`)
    }
    // An animal without a name gets one when it comes to the island.
    if (arrives && isPet(kind) && !petName(profile, id)) {
      setLook({ at: { x: placing.x, z: placing.z + 0.15 }, near: true })
      setActive(`name-${id}`)
    }
  }

  // ---- Playing ----
  const words = gameWords(profile)
  const canGame = { dive: canPlay(words), falling: canPlay(words), memory: canPlayMemory(words) }
  const dipping = useRef([])
  const openGame = (game) => {
    if (run || placing) return
    if (!isRepaired(profile, game)) {
      if (GAME_SPOTS[game]) setLook({ at: GAME_SPOTS[game] })
      return pick(`repair-${game}`)
    }
    if (!canGame[game]) return setActive('few-words')
    Object.assign(scene.current, { depth: 0, level: 0, at: 0, crate: null, caught: 0 })
    setActive(null)
    setRun({ game })
    if (game !== 'dive' || flat) return
    dipping.current = [later(DIP, () => setSplash((n) => n + 1)), later(DIP + SPLASH, () => setUnder(true))]
  }
  // `next` is the card that opens on the island afterwards.
  const closeGame = (next = null) => {
    dipping.current.forEach(clearTimeout) // who leaves on the way to the pier does not go under
    setMoment((m) => ({ ...m, say: null }))
    const back = () => {
      setUnder(false)
      setRun(null)
      if (next) setActive(next)
    }
    if (!under) return back()
    setSplash((n) => n + 1)
    later(SPLASH, back)
  }
  const improvePlace = (game) => {
    play('tap')
    setLook({ at: GAME_SPOTS[game] })
    closeGame(`better-${game}`)
  }
  // A session at a place: 'island' at the building of a topic, 'exam' at the castle, all others at home.
  const startSession = (kind, where, topicId) => {
    const steps = kind === 'exam' ? buildExam(profile, topicId, caps) : buildSession(profile, { mode: kind, topicId, caps })
    setRun({ kind, plot: where, topicId, steps })
    setActive(null)
  }
  useEffect(() => {
    if (!wish) return
    startSession(wish.kind, 'home')
    onWishDone()
  }, [wish])
  const openScene = (kind) => {
    setRun({ kind, plot: plot.id, topicId: plot.topic })
    setActive(null)
  }
  const leave = () => {
    setMoment((m) => ({ ...m, say: null }))
    setRun(null)
  }

  // What a decoration that somebody wishes for still costs: 0 when it can be put up now.
  const keptOf = (kind) => stored(profile).find((d) => d.kind === kind)
  const missingFor = (w) => (w?.ask === 'decor' && !keptOf(w.what) ? Math.max(0, decorKind(w.what).price - coins) : 0)
  const fulfil = (w, plotId) => {
    if (w.ask === 'lesson') startSession('island', plotId, w.topic)
    else if (w.ask === 'game') openGame(w.what)
    else if (w.ask === 'decor') hold(w.what, keptOf(w.what))
    else openScene(w.ask === 'story' ? 'story' : 'roleplay')
  }

  // An activity was finished at a building: the builders can go on.
  const finished = (field) => {
    onMark(run.topicId, { [field]: Date.now() })
    if (field !== 'lessonAt') onDid({ scene: 1 })
    update((p) => raise(p, run.topicId))
  }

  const Game = GAMES[run?.game]
  const Scene = SCENES[run?.kind]
  const pick = (id) => {
    if (run || placing) return
    play('tap')
    setChoice(null)
    setWhy(null)
    setActive(id)
  }
  const map = {
    plots: plots.map((p) => ({ ...p, wish: !!wished[p.topic] && p.step === 4 })),
    open,
    onMist: (id) => pick(`mist-${id}`),
    active,
    onGame: openGame,
    week: Object.keys(places).length ? week : null,
    onWeek: () => pick('week'),
    places: Object.fromEntries(Object.keys(GAMES).map((id) => [id, levelOf(profile, id)])),
    onPlot: pick,
    onPip: () => {
      play('chirp')
      react('cheer')
      if (!run && !placing) setActive('pip')
    },
  }

  const guestMap = guest && {
    plots: guestPlots(t, guest.view),
    open: guest.view.open,
    onMist: () => {},
    active: null,
    onGame: () => {},
    week: null,
    places: guest.view.games,
    onPlot: (id) => {
      const topic = guest.view.plots[id]?.topic
      setSeen(topic ? { name: BUILDINGS[topic].name, icon: BUILDINGS[topic].icon } : id === 'castle' ? { name: 'castle', tr: 'kale', icon: '🏰' } : { name: 'home', tr: 'ev', icon: '🏠' })
    },
    onPip: () => {
      play('chirp')
      react('cheer')
    },
  }

  return (
    <div className={`island-trial ${run ? 'is-lesson' : ''} ${run?.game ? `is-game is-${run.game}` : ''} ${run?.kind === 'roleplay' ? 'is-roleplay' : ''} ${flat ? 'is-flat' : ''}`}>
      {flat ? (
        !run && !guest && <FlatIsland {...map} flags={flags} stage={stage.id} />
      ) : (
        <Guard
          onFail={() => {
            setFlat(true)
            setRun(null)
            setUnder(false)
          }}
        >
          <IslandWorld
            key={`world-${lost.length}`}
            onLost={() => {
              // three times within two minutes: this device cannot carry it, the plain island takes over
              const now = Date.now()
              setReady(false)
              if (lost.filter((at) => now - at < 120_000).length < 2) return setLost([...lost, now])
              setFlat(true)
              setRun(null)
              setUnder(false)
            }}
            {...(guest ? guestMap : map)}
            guest={guest?.name ?? null}
            alwaysDay={profile.light === 'day'}
            look={look}
            visit={run?.plot ?? null}
            flags={guest ? guestMap.plots.filter((p) => p.flag).map((p) => p.id) : flags}
            game={run?.game ?? null}
            under={under}
            scene={scene}
            stage={guest ? guest.view.pip : stage.id}
            moment={moment}
            paused={paused || active === 'wardrobe'}
            hero={guest ? (guest.view.look ?? lookOf(guest)) : lookOf(profile)}
            heroAt={heroAt}
            onHero={() => !guest && pick('wardrobe')}
            onSlot={setSlot}
            decor={guest ? guest.view.decor : others}
            onDecor={(id) => (guest ? setSeen({ kind: guest.view.decor.find((d) => d.id === id).kind }) : pick(`decor-${id}`))}
            hungry={canFeed && !guest ? hungry.slice(0, 12) : []}
            joy={joy}
            onFeed={openMeal}
            wild={guest ? NOTHING : wild}
            cleared={guest ? NOTHING : cleared}
            onWild={(id) => pick(`wild-${id}`)}
            placing={placing && { ...placing, fits }}
            onSpot={(x, z) => setPlacing((p) => p && { ...p, x, z })}
            aim={aim}
            ready={ready}
            onReady={() => setReady(true)}
          />
        </Guard>
      )}
      {!ready && !flat && <p className="island-loading">{t('Getting the island ready…')}</p>}
      {splash > 0 && <div key={splash} className="island-splash" aria-hidden="true" />}
      {run ? (
        <div className={flat ? 'flat-stage' : 'in-world'}>
          {Game ? (
            <Game profile={profile} soundOn={sound.on} world={world} onFinish={(result) => onFinishGame(run.game, result)} onExit={() => closeGame()} place={{ level: levelOf(profile, run.game), onImprove: () => improvePlace(run.game) }} />
          ) : Scene ? (
            <Scene profile={profile} topicId={run.topicId} actions={actions} world={world} onDone={() => finished(run.kind === 'story' ? 'storyAt' : 'roleplayAt')} onExit={leave} />
          ) : (
            <Session
              profile={profile}
              steps={run.steps}
              mode={run.kind}
              topicId={run.topicId}
              actions={actions}
              world={world && { react }}
              onExamDone={(passed) => onMark(run.topicId, passed ? { examPassedAt: Date.now() } : { examFailedOn: todayKey() })}
              onDone={() => {
                onDid({ session: 1 })
                if (run.kind === 'island' && run.topicId !== CUSTOM_TOPIC.id) finished('lessonAt')
              }}
              onExit={leave}
            />
          )}
        </div>
      ) : guest ? (
        <Visit key={guest.id} profile={profile} guest={guest} seen={seen} onSeen={setSeen} flat={flat} onSay={(text) => sound.on && speak(text)} onGave={(giftDay) => {
          update((p) => visited(p, guest.id, giftDay))
          play('fanfare')
          react('cheer')
        }} onLeave={() => travel(null)} />
      ) : (
        <>
          <header className="island-top">
            <button type="button" className="island-who" onClick={() => pick('me')} aria-label={t('{name}: your explorer', { name: profile.name })}>
              <Avatar who={profile} size={36} />
              <span>{profile.name}</span>
              {['offline', 'gone'].includes(sync) && <span aria-hidden="true">⚠️</span>}
            </button>
            <button type="button" className="island-purse" ref={purse} onClick={() => pick('purse')}>
              <Coins n={coins} />
            </button>
          </header>
          {(news || (quiet && !active && wear.length > 0)) && (
            <p className="island-news" role="status">
              {news?.coins > 0 && (
                <span>
                  <Coins n={`+${news.coins}`} />
                </span>
              )}
              {news?.land && <span>🌤️ {t('The mist is gone: {land}', { land: t(LAND_NAMES[news.land]) })}</span>}
              {news?.wild > 0 && <span>🌿 {t.plural(news.wild, 'Something new grows wild on your island.', '{n} new things grow wild on your island.')}</span>}
              {news?.gone && (
                <span>
                  ✨ {t('Cleared:')} <b lang="en">{wildKind(news.gone.kind).en}</b>
                </span>
              )}
              {news?.found?.coins && (
                <span>
                  🎉 {t('Found below:')} <Coins n={news.found.coins} />
                </span>
              )}
              {news?.found?.decor && (
                <span>
                  🎁 {t('Found below: {name}. It waits in your storage.', { name: t.lang === 'tr' ? decorKind(news.found.decor).tr : decorKind(news.found.decor).en })}
                </span>
              )}
              {news?.tasks > 0 && <span>⛵ {t('Task of the week done!')}</span>}
              {news?.happy?.map((name) => (
                <span key={name}>💛 {t('{name} says: Thank you!', { name })}</span>
              ))}
              {!active && wear.map((part) => (
                <span key={part}>
                  🎁 {t('New for you: {name}', { name: t(nameOf(part)) })}{' '}
                  <button type="button" className="btn btn-small" onClick={() => tryOn(part)}>
                    {t('Try it on')}
                  </button>
                </span>
              ))}
              {news?.won.map((name) => (
                <span key={name}>🚩 {t('Your flag flies here: {name}', { name })}</span>
              ))}
              {news?.grown.map(({ name, part }) => (
                <span key={name}>🏗️ {t('{name}: {part} is ready!', { name, part })}</span>
              ))}
            </p>
          )}
          {placing && <PlaceBar {...placing} fits={fits} overgrown={overgrown} onTurn={() => setPlacing((p) => ({ ...p, turn: (p.turn + Math.PI / 4) % (Math.PI * 2) }))} onPut={putDown} onCancel={() => (setPlacing(null), placing.isNew && setActive('shop'))} />}
          {!active && !placing && <Dock profile={profile} wishes={Object.keys(wished).length + (canFeed ? hungry.length : 0)} family={family} flat={flat} ready={ready} open={flat ? [] : open} onLand={(id) => setLook({ id })} onCard={pick} onOpen={onOpen} />}
          {cards()}
        </>
      )}
    </div>
  )

  function cards() {
    if (active === 'welcome')
      return (
        <Card title={`🏝️ ${t('Welcome to your island!')}`}>
          {giftOf(profile.village) > 0 ? (
            <>
              <p>
                {t('A present for all your work so far:')} <Coins n={giftOf(profile.village)} />
              </p>
              {flags.length > 0 && <p>{t('The topics you conquered already have their building, with your flag.')}</p>}
              <p>{t('The first building you put up is free. Tap one of the yellow signs.')}</p>
            </>
          ) : (
            <p>{t('You will build a life here. The first building is a present: tap one of the yellow signs and put it up.')}</p>
          )}
          {!flat && <p>🌿 {t('The island is still wild. Earn coins with your English, clear the plants and wreckage, and make it yours.')}</p>}
          <button type="button" className="btn btn-primary btn-block" onClick={close}>
            {t('Start')}
          </button>
        </Card>
      )
    if (active === 'storm')
      return (
        <Card title={`⛈️ ${t('What a storm!')}`} onClose={close}>
          <p>{t('Wild plants and wreckage are all over the island. Your buildings and decorations are safe.')}</p>
          <p>{t('Tap something wild to clear it for a few coins. Then the place is yours to decorate, and sometimes something lies below.')}</p>
          <button type="button" className="btn btn-primary btn-block" onClick={close}>
            {t('Start')}
          </button>
        </Card>
      )
    if (active?.startsWith('repair-')) {
      const game = active.slice(7)
      return (
        <Card title={`${GAME_ICONS[game]} ${t(GAME_NAMES[game])}`} onClose={close}>
          <p>{t(BROKEN[game])}</p>
          {REPAIRS[game] && <Pay label={t('Repair it:')} price={REPAIRS[game]} coins={coins} onPay={() => fix(game)} onEarn={() => pick('quests')} />}
        </Card>
      )
    }
    if (active?.startsWith('fixed-')) {
      const game = active.slice(6)
      return (
        <Card title={`🎉 ${t('Good as new!')}`} onClose={close}>
          <p>{t('This place is open now. Play here as often as you like.')}</p>
          <button type="button" className="btn btn-primary btn-block" onClick={() => openGame(game)}>
            <span aria-hidden="true">{GAME_ICONS[game]}</span> {t('Play now')}
          </button>
        </Card>
      )
    }
    if (active?.startsWith('better-')) {
      const game = active.slice(7)
      const next = levelOf(profile, game) + 1
      const need = game === 'memory' ? MORE_ROUNDS[next] : 0
      const known = need ? mostPairs(words) : 0
      if (!UPGRADES[next]) return null
      return (
        <Card title={`${GAME_ICONS[game]} ${t(GAME_NAMES[game])} · ${t('Level {n}', { n: next })}`} onClose={close}>
          <p>{t(BETTER[game + next])}</p>
          {known < need ? (
            <p className="island-need">{t('You need {n} words with a picture for this round. You know {m} so far.', { n: need, m: known })}</p>
          ) : (
            <Pay label={t('Improve it:')} price={UPGRADES[next]} coins={coins} onPay={() => better(game)} onEarn={() => pick('quests')} />
          )}
        </Card>
      )
    }
    if (active?.startsWith('improved-')) {
      const game = active.slice(9)
      const level = levelOf(profile, game)
      return (
        <Card title={`🎉 ${t(GAME_NAMES[game])} · ${t('Level {n}', { n: level })}`} onClose={close}>
          <p>{t(BETTER[game + level])}</p>
          <button type="button" className="btn btn-primary btn-block" onClick={() => openGame(game)}>
            <span aria-hidden="true">{GAME_ICONS[game]}</span> {t('Play now')}
          </button>
        </Card>
      )
    }
    if (active?.startsWith('wild-')) {
      const w = wild.find((x) => x.id === active.slice(5))
      return w ? <WildCard wild={w} coins={coins} onClose={close} onClear={() => clear(w)} onEarn={() => pick('quests')} onSay={(text) => sound.on && speak(text)} /> : null
    }
    if (active === 'purse')
      return (
        <Card title={<Coins n={coins} />} onClose={close}>
          <p>{t('Every {n} XP is worth a coin. Lessons, reviews, stories, role-plays, exams and the first 3 mini games of the day bring some.', { n: XP_PER_COIN })}</p>
          {topicsLeft.length > 0 && (
            <p>
              {t('The next building costs:')} <Coins n={price} />
            </p>
          )}
        </Card>
      )
    if (active === 'shop')
      return <Shop profile={profile} coins={coins} onClose={close} onBuy={(kind) => hold(kind)} onTake={(d) => hold(d.kind, d)} onSay={(text) => sound.on && speak(text)} />
    if (active?.startsWith('placed-')) {
      const kind = decorKind(active.slice(7))
      return (
        <Card title={`✨ ${t('Looks great!')}`} onClose={close}>
          <p>{t('Tap it on the island to move it or put it away.')}</p>
          <div className="pip-stages">
            {kind.price <= coins && (
              <button type="button" className="plot-sign" onClick={() => hold(kind.id)}>
                {t('One more')} <Coins n={kind.price} />
              </button>
            )}
            <button type="button" className="plot-sign" onClick={() => setActive('shop')}>
              <span aria-hidden="true">🛒</span> {t('Decorate')}
            </button>
          </div>
        </Card>
      )
    }
    if (active?.startsWith('decor-')) {
      const d = decor.find((x) => x.id === active.slice(6))
      if (!d) return null
      return (
        <DecorCard
          kind={d.kind}
          onClose={close}
          onSay={(text) => sound.on && speak(text)}
          onMove={() => hold(d.kind, d)}
          onStore={() => {
            update((p) => storeDecor(p, d.id))
            play('tap')
            close()
          }}
        >
          {isPet(d.kind) && <PetState profile={profile} pet={d} onFeed={() => openMeal(d.id)} onRename={() => setActive(`name-${d.id}`)} />}
        </DecorCard>
      )
    }
    if (active?.startsWith('name-')) {
      const pet = decor.find((x) => x.id === active.slice(5))
      if (!pet) return null
      return (
        <NameCard
          key={pet.id}
          profile={profile}
          pet={pet}
          onClose={close}
          onName={(name) => {
            update((p) => namePet(p, pet.id, name))
            setJoy({ id: pet.id, at: performance.now() })
            play('coin')
            setActive(`decor-${pet.id}`)
          }}
        />
      )
    }
    if (active?.startsWith('meal-')) {
      const pet = decor.find((x) => x.id === active.slice(5))
      if (!pet) return null
      const next = hungry.find((x) => x.id !== pet.id)
      return (
        <MealCard
          key={pet.id}
          profile={profile}
          pet={pet}
          onSay={(text) => sound.on && speak(text)}
          onBite={() => setJoy({ id: pet.id, at: performance.now() })}
          onFed={() => fed(pet.id)}
          next={next && { id: next.id, kind: next.kind, go: () => openMeal(next.id) }}
          onClose={() => {
            setLook({ at: { x: pet.x, z: pet.z } })
            close()
          }}
        />
      )
    }
    if (active === 'me') return <Me profile={profile} sound={sound} music={music} sync={sync} onClose={close} onLang={onLang} onSwitch={onSwitch} onSettings={() => openScreen('settings')} onWardrobe={() => pick('wardrobe')} />
    if (active?.startsWith('gift-')) {
      const topic = active.slice(5)
      const kept = keptOf(RESIDENTS[topic].gift)
      return <GiftCard topic={topic} flat={flat || !kept} onClose={close} onPut={() => hold(kept.kind, kept)} onSay={(text) => sound.on && speak(text)} />
    }
    if (active === 'week') return <WeekCard profile={profile} state={week} onClose={close} onQuests={() => pick('quests')} onSay={(text) => sound.on && speak(text)} />
    if (active?.startsWith('won-')) {
      const theme = themeOf(active.slice(4))
      const kept = stored(profile).find((d) => d.id === `week-${active.slice(4)}`)
      return <WeekWon theme={theme} prize={prizeOf(theme)} flat={flat || !kept} onClose={close} onPut={() => hold(kept.kind, kept)} onSay={(text) => sound.on && speak(text)} />
    }
    if (active?.startsWith('prize-')) {
      const set = active.slice(6)
      const { id } = PRIZES.find((p) => p.set === set)
      const kept = keptOf(id)
      return <PresentCard kind={id} title={`🏆 ${t('Shelf complete!')}`} text={t('You collected everything on the shelf “{name}”. Only collectors get this, it is not for sale.', { name: t(DECOR_GROUPS.find((g) => g.id === set).name) })} flat={flat || !kept} onClose={close} onPut={() => hold(kept.kind, kept)} onSay={(text) => sound.on && speak(text)} />
    }
    if (active === 'more')
      return (
        <MoreCard
          family={family}
          onClose={close}
          onCard={pick}
          onOpen={(page) => {
            close()
            onOpen(page)
          }}
        />
      )
    if (active === 'quests') return <Quests profile={profile} week={week} onWeek={() => pick('week')} wishes={wishes} pets={decor.filter((d) => isPet(d.kind)).length} hungry={hungry} onFeed={openMeal} wild={flat ? null : wild.length} onWild={() => {
          const here = aim.current?.() ?? { x: 0, z: 0 }
          const [w] = [...wild].sort((a, b) => Math.hypot(a.x - here.x, a.z - here.z) - Math.hypot(b.x - here.x, b.z - here.z))
          setLook({ at: { x: w.x, z: w.z } })
          pick(`wild-${w.id}`)
        }} onVisit={(topic) => pick(now.find((p) => p.topic === topic).id)} onClose={close} onSession={(kind) => startSession(kind, 'home')} onWords={() => openScreen('words', 'starred')} onTry={tryOn} />
    if (active === 'family')
      return (
        <Card title="" onClose={close} className="is-family">
          <FamilyQuest cards={family} won={familyWon} onWonSeen={onFamilySeen} />
          <VisitList profile={profile} family={family} onVisit={travel} />
        </Card>
      )
    if (active === 'presents')
      return (
        <PresentsCard
          presents={presents}
          family={family}
          onSay={(text) => sound.on && speak(text)}
          onClose={() => {
            onPresentsSeen()
            close()
          }}
        />
      )
    if (active === 'pip')
      return (
        <Card title={`🦜 ${MASCOT_NAME} · ${stageLabel(t, stage.id)}`} onClose={close}>
          <PipProgress stage={stage} compact />
        </Card>
      )
    if (active === 'few-words')
      return (
        <Card title={t('Not enough words yet')} onClose={close}>
          <p>{t('Discover a few words in a lesson first. Then you can play with them here.')}</p>
        </Card>
      )
    if (active === 'wardrobe')
      return (
        <WardrobeCard
          profile={profile}
          coins={coins}
          trying={trying}
          onBuy={(part) => {
            update((p) => buyPiece(p, part))
            popElement(purse.current)
            play('coin')
            react('cheer')
          }}
          onClose={() => (setTrying(null), close())}
          onSave={(change) => {
            update((p) => ({ ...p, ...change, settingsAt: Date.now() }))
            setTrying(null)
            close()
            play('fanfare')
            react('cheer')
          }}
        />
      )
    if (active === 'home') {
      const own = activeWords(profile, CUSTOM_TOPIC.id).length
      return (
        <Card title={`🏠 ${t('Your home')}`} onClose={close}>
          <p>{own ? t.plural(own, 'Your own words live here: {n} word.', 'Your own words live here: {n} words.') : t('Your own words live here. Add words you heard today and practice them.')}</p>
          {own > 0 && (
            <button type="button" className="btn btn-primary btn-block" onClick={() => startSession('island', 'home', CUSTOM_TOPIC.id)}>
              {t('Practice my words')}
            </button>
          )}
          <button type="button" className={`btn btn-block ${own ? '' : 'btn-primary'}`} onClick={() => openScreen('words')}>
            {t('Add or see words')}
          </button>
          <button type="button" className="btn btn-block" onClick={() => pick('wardrobe')}>
            <span aria-hidden="true">👕</span> {t('Open the wardrobe')}
          </button>
        </Card>
      )
    }
    if (active === 'castle') return <Castle profile={profile} built={built} why={why} onWhy={setWhy} onClose={close} onExam={(topic) => startSession('exam', 'castle', topic)} onLevelUp={onLevelUp} />
    if (active?.startsWith('mist-')) {
      const region = REGIONS.find((r) => r.id === active.slice(5))
      return (
        <Card title={`☁️ ${t(LAND_NAMES[region.id])}`} onClose={close}>
          <p>{t.plural(region.opens - Object.keys(places).length, 'Still hidden in the mist. {n} more building and new plots open here.', 'Still hidden in the mist. {n} more buildings and new plots open here.')}</p>
        </Card>
      )
    }
    if (!plot) return null
    if (plot.step === 4)
      return <BuildingCard key={plot.id} profile={profile} plot={plot} wish={wishes.find((w) => w.topic === plot.topic)} missing={missingFor(wished[plot.topic])} flat={flat} onSay={(text) => sound.on && speak(text)} onWish={() => fulfil(wished[plot.topic], plot.id)} onClose={close} onLesson={() => startSession('island', plot.id, plot.topic)} onScene={openScene} onCastle={() => pick('castle')} />
    return (
      <Card title={`${plot.icon ?? '🔨'} ${plot.name}`} onClose={close}>
            <p>{t('What shall we build here?')}</p>
            <div className="island-choice">
              {[
                [t('Your topics'), topicsLeft.filter((id) => profile.topics.includes(id))],
                [t('Other topics'), topicsLeft.filter((id) => !profile.topics.includes(id))],
              ].map(
                ([title, ids]) =>
                  ids.length > 0 && (
                    <div key={title} role="group" aria-label={title}>
                      <h3>{title}</h3>
                      {ids.map((id) => (
                        <button key={id} type="button" className="plot-sign" aria-pressed={choice === id} onClick={() => setChoice(id)}>
                          <span aria-hidden="true">{BUILDINGS[id].icon}</span> {t(BUILDINGS[id].name)}
                        </button>
                      ))}
                    </div>
                  ),
              )}
            </div>
            {choice && <p>{t('Its words: {topic}', { topic: t(topicById(choice).name) })}</p>}
            <button type="button" className="btn btn-primary btn-block" disabled={price > coins || !choice} onClick={() => build(plot.id, choice)}>
              {price ? (
                <>
                  {t('Build:')} <Coins n={price} />
                </>
              ) : (
                `🎁 ${t('Build: the first one is free')}`
              )}
            </button>
            {price > coins && (
              <p className="island-need">
                {t('Still missing:')} <Coins n={price - coins} />. {t('Take a lesson or play a mini game to earn them.')}
              </p>
            )}
      </Card>
    )
  }
}

// These have no room in the menu of a phone. There they are in the card behind "More".
function extraItems(t, family, onCard, onOpen) {
  const week = weekStatus(family)
  return [
    ['🖼️', t('Card album'), null, () => onOpen('album')],
    ['🎙️', t('Speaking'), null, () => onOpen('speak')],
    ['🏴‍☠️', t('Family quest'), week.goal ? `${Math.min(100, Math.floor((week.total / week.goal) * 100))}%` : null, () => onCard('family')],
  ]
}

function MoreCard({ family, onCard, onOpen, onClose }) {
  const t = useT()
  return (
    <Card title={t('More')} onClose={onClose}>
      <div className="more-items">
        {extraItems(t, family, onCard, onOpen).map(([icon, name, badge, go]) => (
          <button key={name} type="button" className="plot-sign" onClick={go}>
            <span aria-hidden="true">{icon}</span> {name}
            {badge && <span className="sign-level tabular">{badge}</span>}
          </button>
        ))}
      </div>
    </Card>
  )
}

// The buttons at the bottom: the lands to fly to, and everything that is not a place on the island.
function Dock({ profile, wishes, family, flat, ready, open, onLand, onCard, onOpen }) {
  const t = useT()
  const due = dueCount(profile)
  const items = [
    ['📋', t('Quests'), due + wishes || null, () => onCard('quests')],
    // placing something needs the 3D island, finished loading
    ...(flat || !ready ? [] : [['🛒', t('Decorate'), null, () => onCard('shop')]]),
    ['📒', t('My words'), null, () => onOpen('words')],
    ...extraItems(t, family, onCard, onOpen).map((item) => [...item, 'is-extra']),
    ['☰', t('More'), null, () => onCard('more'), 'is-more'],
  ]
  return (
    <div className="island-dock">
      {open.length > 1 && (
        <nav className="island-lands" aria-label={t('Lands')}>
          {open.map((id) => (
            <button key={id} type="button" className="plot-sign" onClick={() => onLand(id)}>
              {t(LAND_NAMES[id])}
            </button>
          ))}
        </nav>
      )}
      <nav className="island-menu" aria-label={t('Menu')}>
        {items.map(([icon, name, badge, go, kind]) => (
          <button key={name} type="button" className={kind} onClick={go}>
            <span aria-hidden="true">{icon}</span>
            <small>{name}</small>
            {badge && <b className="tabular">{badge}</b>}
          </button>
        ))}
      </nav>
    </div>
  )
}

// The mirror at home: the explorer's own character.
function WardrobeCard({ profile, coins, trying, onBuy, onClose, onSave }) {
  const t = useT()
  const [look, setLook] = useState(() => {
    const now = lookOf(profile)
    return trying ? wearing(now, trying) : now
  })
  const missing = missingParts(profile, look)[0]
  const goal = missing && goalOf(profile, missing)
  const price = missing && PRICED[missing]
  return (
    <Card title={`👕 ${t('My character')}`} onClose={onClose} className="is-wardrobe">
      <Wardrobe look={look} onChange={setLook} profile={profile} shop start={trying ? tabOf(trying) : undefined} />
      {goal && (
        <div className="island-growth">
          <span>
            <strong>🎯 {t(nameOf(missing))}:</strong> {t(goal.text)} ({goal.have}/{goal.need})
          </span>
          <Bar value={goal.have / goal.need} />
        </div>
      )}
      {price && (
        <button type="button" className="btn btn-primary btn-block" disabled={price > coins} onClick={() => onBuy(missing)}>
          {t('Buy: {name}', { name: t(nameOf(missing)) })} <Coins n={price} />
        </button>
      )}
      {price > coins && <p className="muted">{t.plural(price - coins, '{n} more coin and it is yours.', '{n} more coins and it is yours.')}</p>}
      {!missing && <button type="button" className="btn btn-primary btn-block" onClick={() => onSave({ avatar: look })}>
        {t('Save')}
      </button>}
    </Card>
  )
}

function Me({ profile, sound, music, sync, onClose, onLang, onSwitch, onSettings, onWardrobe }) {
  const t = useT()
  const rank = rankInfo(totalXp(profile))
  const today = todayXp(profile)
  return (
    <Card title={profile.name} onClose={onClose}>
      <div className="island-growth">
        <span>
          {t(levelName(profile.level))} · {t('Rank {n}', { n: rank.rank })} · {t('{into} / {need} XP to the next rank', { into: rank.into, need: rank.need })}
        </span>
        <Bar value={rank.into / rank.need} />
        <span>
          {t('Daily goal')}: {Math.min(today, profile.dailyGoal)}/{profile.dailyGoal} XP · 🔥 {t('Days in a row')}: {liveStreak(profile)}
        </span>
        <Bar value={today / profile.dailyGoal} />
        <span className={`sync sync-${sync}`}>{t(SYNC_LABEL[sync])}</span>
      </div>
      <div className="island-toggles">
        <button type="button" className="icon-btn" onClick={sound.toggle} aria-label={sound.on ? t('Mute sounds') : t('Turn sounds on')}>
          {sound.on ? '🔊' : '🔈'}
        </button>
        <button type="button" className={`icon-btn music-btn ${music.on ? '' : 'is-off'}`} onClick={music.toggle} aria-label={music.on ? t('Turn music off') : t('Turn music on')} aria-pressed={music.on}>
          🎵
        </button>
        <LangSwitch value={langOf(profile, t.lang)} onChange={onLang} />
      </div>
      <div className="pip-stages">
        <button type="button" className="plot-sign" onClick={onWardrobe}>
          <span aria-hidden="true">👕</span> {t('My character')}
        </button>
        <button type="button" className="plot-sign" onClick={onSettings}>
          <span aria-hidden="true">⚙️</span> {t('Settings')}
        </button>
        <button type="button" className="plot-sign" onClick={onSwitch}>
          <span aria-hidden="true">🚪</span> {t('Sign out')}
        </button>
      </div>
    </Card>
  )
}

// Everything that is not tied to a topic: the daily review, tricky and starred words.
function Quests({ profile, week, onWeek, wishes, pets, hungry, onFeed, wild, onWild, onVisit, onClose, onSession, onWords, onTry }) {
  const t = useT()
  const due = dueCount(profile)
  const tricky = trickyWords(profile)
  const starred = starredWords(profile)
  const nextDue = nextDueAt(profile)
  const games = rewardsLeft(profile)
  const goal = nextGoal(profile)
  const row = (icon, title, text, n, label, kind) => (
    <li>
      <span aria-hidden="true">{icon}</span>
      <div>
        <strong>{title}</strong>
        <span className="muted">{text}</span>
      </div>
      {n > 0 && (
        <button type="button" className="btn btn-primary btn-small" onClick={() => onSession(kind)}>
          {label}
        </button>
      )}
    </li>
  )
  return (
    <Card title={t("Today's quests")} onClose={onClose}>
      <WeekRow state={week} onOpen={onWeek} />
      <WishRows profile={profile} wishes={wishes} onOpen={onVisit} />
      {wishes.length > 0 && <h3>{t('Your words')}</h3>}
      <ul className="island-quests">
        {row(
          '🧭',
          t('Daily review'),
          due
            ? t.plural(due, '{n} word is ready to review.', '{n} words are ready to review.')
            : nextDue
              ? t('All caught up. Next review in {wait}.', { wait: formatWait(nextDue - Date.now(), t) })
              : t('Put up a building and collect your first words there.'),
          due,
          t.plural(due, 'Review {n} word', 'Review {n} words'),
          'review',
        )}
        {row(
          '🐙',
          t('Tricky words'),
          tricky.length ? t('Words you missed come back here until you beat them.') : t('Miss a word and it joins the boss fight. None yet!'),
          tricky.length,
          t.plural(tricky.length, 'Fight {n} tricky word', 'Fight {n} tricky words'),
          'tricky',
        )}
        {row(
          '⭐',
          t('Starred words'),
          starred.length ? t('Your chosen words. They also come back in every daily review.') : t('Tap ☆ next to any word to keep practicing it, even when you know it.'),
          starred.length,
          t('Practice {n} starred', { n: starred.length }),
          'starred',
        )}
        {pets > 0 && (
          <li>
            <span aria-hidden="true">{FOOD[hungry[0]?.kind] ?? '💛'}</span>
            <div>
              <strong>{t('Feed the animals')}</strong>
              <span className="muted">{hungry.length ? hungry.length === 1 && hungry[0].name ? t('{name} is hungry.', { name: callPet(t, profile, hungry[0]) }) : t.plural(hungry.length, '{n} animal is hungry.', '{n} animals are hungry.') : t('All of them are full and happy.')}</span>
            </div>
            {hungry.length > 0 && (
              <button type="button" className="btn btn-small" onClick={() => onFeed(hungry[0].id)}>
                {t('Feed it')}
              </button>
            )}
          </li>
        )}
        {wild !== null && (
          <li>
            <span aria-hidden="true">🌿</span>
            <div>
              <strong>{t('Clear the island')}</strong>
              <span className="muted">{wild ? t.plural(wild, '{n} wild thing takes up room.', '{n} wild things take up room.') : t('All clear! New ones can come up every {n} hours.', { n: WILD_HOURS })}</span>
            </div>
            {wild > 0 && (
              <button type="button" className="btn btn-small" onClick={onWild}>
                {t('Show me')}
              </button>
            )}
          </li>
        )}
        {goal && (
          <li>
            <span aria-hidden="true">🎯</span>
            <div>
              <strong>{t('New clothes: {name}', { name: t(nameOf(goal.part)) })}</strong>
              <span className="muted">
                {t(goal.text)} ({goal.have}/{goal.need})
              </span>
            </div>
            <button type="button" className="btn btn-small" onClick={() => onTry(goal.part)}>
              {t('Try it on')}
            </button>
          </li>
        )}
      </ul>
      {starred.length > 0 && (
        <button type="button" className="link-btn" onClick={onWords}>
          {t('See all')} ⭐
        </button>
      )}
      <p className="muted">{games ? t.plural(games, '{n} more mini game gives XP today.', '{n} more mini games give XP today.') : t("Today's XP games are done. Now play for your record!")}</p>
    </Card>
  )
}

// The steps of a building, and what brings the next one.
const PART_ICONS = ['🧱', '🚪', '🪟', '🏠', '🌷', '🎉']
function Steps({ plot }) {
  const t = useT()
  const { stage } = plot
  const part = t(PARTS[stage] ?? '')
  const left = Math.max(1, (plot.next ?? 0) - plot.known)
  return (
    <div className="island-growth">
      <ol className="steps" aria-label={t('Step {n} of {total}', { n: stage, total: PARTS.length })}>
        {PARTS.map((name, i) => (
          <li key={name} className={i < stage ? 'is-done' : i === stage ? 'is-next' : ''} title={t(name)}>
            <span aria-hidden="true">{PART_ICONS[i]}</span>
          </li>
        ))}
      </ol>
      {stage >= ROOF && plot.next && <Bar value={plot.known / plot.next} />}
      <span>
        {stage >= PARTS.length ? (
          t('This building is finished. It looks wonderful!')
        ) : (
          <>
            <strong>{t('Next: {part}', { part })}</strong> <Coins n={`+${STEP_COINS}`} />
            <br />
            {stage < ROOF ? t('Finish one lesson, story or role-play here.') : t.plural(left, 'Learn {n} more word.', 'Learn {n} more words.')}
          </>
        )}
      </span>
    </div>
  )
}

// A building: its steps, its lesson, story and role-play, and what to do next.
function BuildingCard({ profile, plot, wish, missing, flat, onSay, onWish, onClose, onLesson, onScene, onCastle }) {
  const t = useT()
  const [note, setNote] = useState(null)
  const s = islandState(profile, plot.topic, 0)
  const items = activeWords(profile, plot.topic)
  const left = s.current < 0 ? 0 : s.stages[s.current].words.length - s.stages[s.current].done
  const canTalk = s.castleOpen || s.conquered
  const storyNote = t('The story opens when the first {n} stages have a star.', { n: TOWER_STAGE })
  const talkNote = castleNote(t, s)
  // The one thing worth doing next has the big button.
  const next =
    s.towerOpen && !s.storyDone
      ? { ask: 'story', text: t('A story is waiting for you.'), label: t('Listen to the story'), go: () => onScene('story') }
      : s.castleOpen && !s.roleplayDone && !s.conquered
        ? { ask: 'talk', text: t('Time to talk to the people here.'), label: t('Start the role-play'), go: () => onScene('roleplay') }
        : s.castleOpen && !s.conquered && !s.examBlocked
          ? { text: t('One last challenge waits at the castle.'), label: t('Go to the castle'), go: onCastle }
          : {
              ask: 'lesson',
              text: s.current >= 0 ? t.plural(left, 'Stage {n}: answer 1 more word right to earn its star.', 'Stage {n}: answer {left} more words right to earn its star.', { n: s.current + 1, left }) : s.due || s.fresh ? t('{due} to review and {fresh} new today.', { due: s.due, fresh: s.fresh }) : t('Your words are resting until their next review. Sleep helps them settle in.'),
              label: s.due || s.fresh ? t('Start the lesson') : t('Extra practice'),
              go: onLesson,
            }
  // The wish of the resident has a button of its own; the same thing is not offered twice.
  const wished = wish && !wish.done && wish.ask === next.ask
  const side = (icon, name, open, locked, go) => (
    <button type="button" className={`plot-sign ${open ? '' : 'is-locked'}`} onClick={open ? go : () => setNote(locked)}>
      <span aria-hidden="true">{open ? icon : '🔒'}</span> {name}
    </button>
  )
  return (
    <Card
      onClose={onClose}
      title={
        <>
          {plot.icon} {plot.name}
        </>
      }
    >
      <WishBox profile={profile} topic={plot.topic} wish={wish} missing={missing} flat={flat} onSay={onSay} onGo={onWish} />
      <Steps plot={plot} />
      <StagePath stages={s.stages} current={s.current} onPlay={onLesson} />
      <p>{next.text}</p>
      {!wished && (
        <button type="button" className="btn btn-primary btn-block" onClick={next.go}>
          {next.label}
        </button>
      )}
      <div className="pip-stages">
        {next.go !== onLesson && side('✏️', t('Lesson'), true, null, onLesson)}
        {side('📖', t('Story'), s.towerOpen, storyNote, () => onScene('story'))}
        {side('🎭', t('Role-play'), canTalk, talkNote, () => onScene('roleplay'))}
      </div>
      {note && (
        <p className="island-need" role="status">
          🔒 {note}
        </p>
      )}
      <details className="island-words">
        <summary>{t('Words and phrases')}</summary>
        <ul className="word-chips">
          {items.map((w) => {
            const met = !!profile.cards[w.id]
            return (
              <li key={w.id} className="word-chip" title={met ? w.tr : t('Not discovered yet')}>
                {met ? w.en : '???'}
              </li>
            )
          })}
        </ul>
      </details>
    </Card>
  )
}

const castleNote = (t, s) => {
  const two = s.stages.filter((x) => x.stars >= CASTLE_STARS).length
  if (!s.castleOpen) return two < s.stages.length ? t('Opens when every stage has two stars ({n}/{total}).', { n: two, total: s.stages.length }) : t('Listen to the story first.')
  return s.roleplayDone ? t('The castle held today. Practice your tricky words and try again tomorrow.') : t('Do the role-play first.')
}

function Castle({ profile, built, why, onWhy, onClose, onExam, onLevelUp }) {
  const t = useT()
  const chest = chestProgress(profile)
  const upcoming = nextLevel(profile.level)
  const list = built.map((p) => ({ ...p, s: islandState(profile, p.topic, 0) }))
  const canTry = (s) => s.conquered || (s.castleOpen && s.roleplayDone && !s.examBlocked)
  const closed = list.find((p) => p.topic === why)
  return (
    <Card title={`🏰 ${t('Castle')}`} onClose={onClose}>
      <p>{built.length ? t('Every building has its exam here. Pass with {pct}% and your flag flies on it.', { pct: Math.round(passMark(profile.level) * 100) }) : t('The exams are here. Put up a building first.')}</p>
      <div className="pip-stages island-exams">
        {list.map((p) => (
          <button key={p.id} type="button" className={`plot-sign ${canTry(p.s) ? '' : 'is-locked'}`} onClick={() => (canTry(p.s) ? onExam(p.topic) : onWhy(p.topic))}>
            <span aria-hidden="true">{p.s.conquered ? '🚩' : canTry(p.s) ? p.icon : '🔒'}</span> {p.name}
          </button>
        ))}
      </div>
      {closed && (
        <p className="island-need" role="status">
          🔒 {closed.name}: {castleNote(t, closed.s)}
        </p>
      )}
      <div className="island-growth island-chest">
        <span>
          {chest.ready ? '💎' : '🗝️'} {t('Treasure chest')}: {t('{n} of your {total} topics conquered at {level} level', { n: chest.conquered, total: chest.total, level: t(levelName(profile.level)) })}
        </span>
        <Bar value={chest.total ? chest.conquered / chest.total : 0} />
        {chest.ready && (
          <>
            <span>{upcoming ? t('Treasure found! You are ready for {next}. Your progress so far stays with you.', { next: t(upcoming.name) }) : t('You conquered every level!')}</span>
            {upcoming && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  play('fanfare')
                  onLevelUp(upcoming.id)
                  onClose()
                }}
              >
                {t('Go to {level}', { level: t(upcoming.name) })}
              </button>
            )}
          </>
        )}
      </div>
    </Card>
  )
}
