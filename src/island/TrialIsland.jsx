// The trial of the new 3D island. Opens only at the address ending in #ada and is not part of the game
// yet. The lessons are the real ones, but with a made-up explorer that lives only while the page is open:
// nothing is saved, on this device or in the cloud.
import { useEffect, useRef, useState } from 'react'
import FallingWords from '../components/FallingWords.jsx'
import MemoryGame from '../components/MemoryGame.jsx'
import RolePlay from '../components/RolePlay.jsx'
import Session from '../components/Session.jsx'
import StoryTower from '../components/StoryTower.jsx'
import TreasureDive from '../components/TreasureDive.jsx'
import { finishGame } from '../lib/games.js'
import { LangRoot } from '../lib/i18n.js'
import { buildExam } from '../lib/islands.js'
import { mascotStage, strongCount } from '../lib/mascot.js'
import { playMusic } from '../lib/music.js'
import { awardXp, newProgress } from '../lib/progress.js'
import { caps } from '../lib/speech.js'
import { applyAnswer, buildSession, discoverCard, isStarred } from '../lib/srs.js'
import { ALL_ITEMS } from '../data/topics.js'
import IslandWorld from './IslandWorld.jsx'
import './island.css'

const START = [
  { id: 'p1', topic: 'food', model: 'market', step: 4, resident: 'Rogue', icon: '☕', name: 'Kafe', about: 'Yemek ve içecek kelimeleri burada.' },
  { id: 'p2', topic: 'tech', model: 'blacksmith', step: 4, resident: 'Barbarian', icon: '🛠️', name: 'Atölye', about: 'Teknoloji kelimeleri burada.' },
  { id: 'p3', topic: 'nature', model: 'lumbermill', step: 4, resident: 'Mage', icon: '🌲', name: 'Orman evi', about: 'Doğa ve hava kelimeleri burada.' },
  { id: 'p4', topic: 'animals', model: 'windmill', step: 0, resident: 'Barbarian', icon: '🐄', name: 'Çiftlik', about: 'Hayvan kelimeleri burada.' },
  { id: 'p5', topic: 'school', model: 'home_B', step: 0, resident: 'Mage', icon: '🏫', name: 'Okul', about: 'Okul kelimeleri burada.' },
]
const SAY_MS = 3200
const GAMES = { dive: TreasureDive, falling: FallingWords, memory: MemoryGame }
const SCENES = { story: StoryTower, roleplay: RolePlay }
const DIP = 1350 // the flight to the pier, before the camera goes under water
const SPLASH = 260 // the splash covers the screen after this

// How many strong words show each stage of Pip in the trial.
const PIP_STAGES = [
  { id: 'egg', strong: 0, icon: '🥚', name: 'Yumurta' },
  { id: 'chick', strong: 10, icon: '🐣', name: 'Yavru' },
  { id: 'young', strong: 40, icon: '🦜', name: 'Genç' },
  { id: 'captain', strong: 90, icon: '🏴‍☠️', name: 'Kaptan' },
]

// The guest has met the easy words; the first `strong` of them well enough to make Pip grow.
const known = (strong) => Object.fromEntries(ALL_ITEMS.filter((w) => w.level === 'beginner').slice(0, 90).map((w, i) => [w.id, { box: i < strong ? 6 : 1, due: Date.now() + 9e9, lapses: 0, right: 6, wrong: 0, focus: false, at: 1 }]))
const guest = () => ({ ...newProgress({ id: 'deneme', name: 'Deneme', avatar: '🦊', color: '#4FA3F7', level: 'intermediate', topics: START.map((p) => p.topic), lang: 'tr' }), cards: known(90) })

export default function TrialIsland() {
  const [profile, setProfile] = useState(guest)
  const [plots, setPlots] = useState(START)
  const [active, setActive] = useState(null)
  const [run, setRun] = useState(null)
  const [moment, setMoment] = useState({ mood: 'idle', say: null, at: -9999, n: 0 })
  const [fps, setFps] = useState(0)
  const [flags, setFlags] = useState([]) // plots whose exam was passed
  const [ready, setReady] = useState(false)
  const [under, setUnder] = useState(false)
  const [splash, setSplash] = useState(0)
  const [slot, setSlot] = useState(null) // where the 3D world lets a game draw its cards or its word
  const scene = useRef({ depth: 0, at: 0, crate: null, caught: 0 })
  const timers = useRef([])
  const sayTimer = useRef(null)
  useEffect(
    () => () => {
      timers.current.forEach(clearTimeout)
      clearTimeout(sayTimer.current)
    },
    [],
  )

  const react = (mood, say = null) => {
    setMoment((m) => ({ mood, say, at: performance.now(), n: m.n + 1 }))
    clearTimeout(sayTimer.current)
    if (say) sayTimer.current = setTimeout(() => setMoment((m) => ({ ...m, say: null })), SAY_MS)
  }

  const stage = mascotStage(strongCount(profile)).id
  const plot = plots.find((p) => p.id === active)
  const build = (id) => {
    const step = (n) => setPlots((all) => all.map((p) => (p.id === id ? { ...p, step: n } : p)))
    step(1)
    timers.current.push(
      setTimeout(() => step(2), 900),
      setTimeout(() => step(3), 1800),
      setTimeout(() => {
        step(4)
        react('cheer')
      }, 2700),
    )
  }

  const later = (ms, fn) => timers.current.push(setTimeout(fn, ms))
  const openGame = (game) => {
    if (run) return
    Object.assign(scene.current, { depth: 0, level: 0, at: 0, crate: null, caught: 0 })
    setActive(null)
    setRun({ game })
    if (game !== 'dive') return
    later(DIP, () => setSplash((n) => n + 1))
    later(DIP + SPLASH, () => setUnder(true))
  }
  const closeGame = () => {
    playMusic(null)
    setMoment((m) => ({ ...m, say: null }))
    if (!under) return setRun(null)
    setSplash((n) => n + 1)
    later(SPLASH, () => {
      setUnder(false)
      setRun(null)
    })
  }

  const learn = () => {
    setRun({ kind: 'island', plot: plot.id, topicId: plot.topic, steps: buildSession(profile, { mode: 'island', topicId: plot.topic, caps }) })
    setActive(null)
  }
  const openScene = (kind) => {
    setRun({ kind, plot: plot.id, topicId: plot.topic })
    setActive(null)
  }
  const openExam = (p) => {
    setRun({ kind: 'exam', plot: 'castle', of: p.id, topicId: p.topic, steps: buildExam(profile, p.topic, caps) })
    setActive(null)
  }
  const leave = () => {
    setMoment((m) => ({ ...m, say: null }))
    setRun(null)
  }

  const setCard = (id, change) => setProfile((p) => ({ ...p, cards: { ...p.cards, [id]: change(p.cards[id]) } }))
  const actions = {
    answer: (id, correct) => setCard(id, (c) => applyAnswer(c, correct)),
    discover: (id, known) => setCard(id, () => discoverCard(known)),
    star: (id) => setProfile((p) => ({ ...p, starred: { ...p.starred, [id]: { on: !isStarred(p, id), at: Date.now() } } })),
    xp: (amount) => setProfile((p) => awardXp(p, amount, 'deneme')),
  }

  const Game = GAMES[run?.game]
  const Scene = SCENES[run?.kind]

  return (
    <LangRoot lang="tr">
      <div className={`island-trial ${run ? 'is-lesson' : ''} ${run?.game ? `is-game is-${run.game}` : ''} ${run?.kind === 'roleplay' ? 'is-roleplay' : ''}`}>
        <IslandWorld
          plots={plots}
          active={active}
          visit={run?.plot ?? null}
          flags={flags}
          game={run?.game ?? null}
          under={under}
          scene={scene}
          stage={stage}
          moment={moment}
          onGame={openGame}
          onSlot={setSlot}
          onPlot={(id) => !run && setActive(id)}
          onPip={() => {
            react('cheer')
            if (!run) setActive('pip')
          }}
          ready={ready}
          onReady={() => setReady(true)}
          onFps={(n, info) => {
            setFps(n)
            window.__island = { fps: n, calls: info.calls, triangles: info.triangles }
          }}
        />
        {!ready && <p className="island-loading">Ada hazırlanıyor…</p>}
        {splash > 0 && <div key={splash} className="island-splash" aria-hidden="true" />}
        {Game ? (
          <div className="in-world">
            <Game
              profile={profile}
              soundOn
              world={{ react, scene, slot }}
              onFinish={(result) => setProfile((p) => finishGame(p, run.game, result, 'deneme'))}
              onExit={closeGame}
            />
          </div>
        ) : Scene ? (
          <div className="in-world">
            <Scene profile={profile} topicId={run.topicId} actions={actions} world={{ react, scene, slot }} onDone={() => {}} onExit={leave} />
          </div>
        ) : run ? (
          <div className="in-world">
            <Session profile={profile} steps={run.steps} mode={run.kind} topicId={run.topicId} actions={actions} world={{ react }} onExamDone={(passed) => passed && setFlags((f) => [...new Set([...f, run.of])])} onExit={leave} />
          </div>
        ) : (
          <>
            <header className="island-top">
              <a className="island-back" href="./">
                ← Oyuna dön
              </a>
              <span className="island-note">
                Deneme adası <span className="tabular">· saniyede {fps} kare</span>
              </span>
            </header>
            {active === 'pip' && (
              <section className="island-card in-world" aria-live="polite">
                <button type="button" className="island-close" aria-label="Kapat" onClick={() => setActive(null)}>
                  ✕
                </button>
                <h2>🦜 Pip</h2>
                <p>Pip, sen kelimeleri iyice öğrendikçe büyür. Denemede evrelerini buradan görebilirsin.</p>
                <div className="pip-stages">
                  {PIP_STAGES.map((s) => (
                    <button key={s.id} type="button" className="plot-sign" aria-pressed={stage === s.id} onClick={() => setProfile((p) => ({ ...p, cards: known(s.strong) }))}>
                      <span aria-hidden="true">{s.icon}</span> {s.name}
                    </button>
                  ))}
                </div>
              </section>
            )}
            {active === 'castle' && (
              <section className="island-card in-world" aria-live="polite">
                <button type="button" className="island-close" aria-label="Kapat" onClick={() => setActive(null)}>
                  ✕
                </button>
                <h2>🏰 Kale</h2>
                <p>Her binanın sınavı burada. Geçersen o binaya bayrağın dikilir. Denemede hepsi açık.</p>
                <div className="pip-stages">
                  {plots
                    .filter((p) => p.step === 4)
                    .map((p) => (
                      <button key={p.id} type="button" className="plot-sign" onClick={() => openExam(p)}>
                        <span aria-hidden="true">{flags.includes(p.id) ? '🚩' : p.icon}</span> {p.name}
                      </button>
                    ))}
                </div>
              </section>
            )}
            {active && !['pip', 'castle'].includes(active) && (
              <section className="island-card in-world" aria-live="polite">
                <button type="button" className="island-close" aria-label="Kapat" onClick={() => setActive(null)}>
                  ✕
                </button>
                <h2>{active === 'home' ? '🏠 Senin evin' : `${plot.icon} ${plot.name}`}</h2>
                <p>{active === 'home' ? 'Burası senin evin olacak. Altın kazandıkça büyütüp süsleyeceksin.' : plot.about}</p>
                {plot && plot.step < 4 && (
                  <button type="button" className="btn btn-primary btn-block" disabled={plot.step > 0} onClick={() => build(plot.id)}>
                    {plot.step ? 'İnşaat sürüyor…' : 'Kur (deneme, bedava)'}
                  </button>
                )}
                {plot?.step === 4 && (
                  <>
                    <button type="button" className="btn btn-primary btn-block" onClick={learn}>
                      Derse başla
                    </button>
                    <div className="pip-stages">
                      <button type="button" className="plot-sign" onClick={() => openScene('story')}>
                        <span aria-hidden="true">📖</span> Hikâye
                      </button>
                      <button type="button" className="plot-sign" onClick={() => openScene('roleplay')}>
                        <span aria-hidden="true">🎭</span> Rol yap
                      </button>
                    </div>
                  </>
                )}
              </section>
            )}
          </>
        )}
      </div>
    </LangRoot>
  )
}
