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
import { buildExam, islandKey } from '../lib/islands.js'
import { mascotStage, strongCount } from '../lib/mascot.js'
import { playMusic } from '../lib/music.js'
import { awardXp, newProgress, todayKey } from '../lib/progress.js'
import { caps } from '../lib/speech.js'
import { applyAnswer, buildSession, discoverCard, isStarred } from '../lib/srs.js'
import { popElement } from '../lib/juice.js'
import { play } from '../lib/sound.js'
import { buildOn, coinsOf, giftOf, growth, hasFlag, isBuilt, nextPrice, startVillage, XP_PER_COIN } from '../lib/village.js'
import { ALL_ITEMS } from '../data/topics.js'
import IslandWorld from './IslandWorld.jsx'
import './island.css'

const START = [
  { id: 'p1', topic: 'food', model: 'market', resident: 'Rogue', icon: '☕', name: 'Kafe', about: 'Yemek ve içecek kelimeleri burada.' },
  { id: 'p2', topic: 'tech', model: 'blacksmith', resident: 'Barbarian', icon: '🛠️', name: 'Atölye', about: 'Teknoloji kelimeleri burada.' },
  { id: 'p3', topic: 'nature', model: 'lumbermill', resident: 'Mage', icon: '🌲', name: 'Orman evi', about: 'Doğa ve hava kelimeleri burada.' },
  { id: 'p4', topic: 'animals', model: 'windmill', resident: 'Barbarian', icon: '🐄', name: 'Çiftlik', about: 'Hayvan kelimeleri burada.' },
  { id: 'p5', topic: 'school', model: 'home_B', resident: 'Mage', icon: '🏫', name: 'Okul', about: 'Okul kelimeleri burada.' },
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

// Easy words of topics without a building here; the first `strong` of them well enough to make Pip grow.
const known = (strong) => Object.fromEntries(ALL_ITEMS.filter((w) => w.level === 'beginner' && START.every((p) => p.topic !== w.topic)).slice(0, 90).map((w, i) => [w.id, { box: i < strong ? 6 : 1, due: Date.now() + 9e9, lapses: 0, right: 6, wrong: 0, focus: false, at: 1 }]))
const cafeWords = () => ALL_ITEMS.filter((w) => w.topic === 'food' && w.level === 'intermediate' && !w.easy).slice(0, 14)
const player = () => newProgress({ id: 'deneme', name: 'Deneme', avatar: '🦊', color: '#4FA3F7', level: 'intermediate', topics: START.map((p) => p.topic), lang: 'tr' })
// Two explorers to try the island with: one who starts today, and one who played on the old map before.
const GUESTS = {
  new: () => startVillage(player()),
  old: () =>
    startVillage(
      awardXp(
        {
          ...player(),
          cards: { ...known(90), ...Object.fromEntries(cafeWords().map((w) => [w.id, { box: 3, due: Date.now() + 9e7, lapses: 0, right: 2, wrong: 0, focus: false, at: 1 }])) },
          islands: { 'intermediate:food': { examPassedAt: 1 } },
        },
        620,
        'deneme',
      ),
    ),
}

const Coins = ({ n }) => (
  <span className="coins">
    <span className="coin" aria-hidden="true" />
    <span className="tabular">{n}</span>
    <span>altın</span>
  </span>
)

export default function TrialIsland() {
  const [profile, setProfile] = useState(GUESTS.old)
  const [site, setSite] = useState({}) // building sites: plot id -> 1, 2 or 3
  const [active, setActive] = useState('welcome')
  const [news, setNews] = useState(null) // what the last game brought: coins, grown buildings
  const purse = useRef(null)
  const [run, setRun] = useState(null)
  const [moment, setMoment] = useState({ mood: 'idle', say: null, at: -9999, n: 0 })
  const [fps, setFps] = useState(0)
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

  const later = (ms, fn) => timers.current.push(setTimeout(fn, ms))
  const react = (mood, say = null) => {
    setMoment((m) => ({ mood, say, at: performance.now(), n: m.n + 1 }))
    clearTimeout(sayTimer.current)
    if (say) sayTimer.current = setTimeout(() => setMoment((m) => ({ ...m, say: null })), SAY_MS)
  }

  const stage = mascotStage(strongCount(profile)).id
  const coins = coinsOf(profile)
  const price = nextPrice(profile)
  const now = START.map((p) => ({ ...p, step: site[p.id] ?? (isBuilt(profile, p.topic) ? 4 : 0), ...growth(profile, p.topic) }))
  // Nothing on the island changes behind an open lesson: buildings grow when the explorer comes back.
  const before = useRef(null)
  if (!run || !before.current) before.current = now
  const plots = run ? before.current : now
  const flags = START.filter((p) => hasFlag(profile, p.topic)).map((p) => p.id)
  const plot = plots.find((p) => p.id === active)

  // Back on the island: tell what was earned.
  const start = useRef(null)
  useEffect(() => {
    if (run) {
      start.current ??= { coins, levels: now.map((p) => p.level), flags }
      setNews(null)
      return
    }
    if (!start.current) return
    const was = start.current
    start.current = null
    const grown = now.filter((p, i) => p.step === 4 && p.level > was.levels[i]).map((p) => p.name)
    const won = now.filter((p) => flags.includes(p.id) && !was.flags.includes(p.id)).map((p) => p.name)
    if (coins === was.coins && !grown.length && !won.length) return
    setNews({ coins: coins - was.coins, grown, won })
    later(900, () => {
      play(grown.length ? 'fanfare' : 'coin')
      popElement(purse.current)
    })
    later(7000, () => setNews(null))
    if (grown.length || won.length) react('cheer')
  }, [run])

  const build = (id) => {
    if (site[id] || price > coins) return
    const step = (n) => setSite((s) => ({ ...s, [id]: n }))
    setProfile((p) => buildOn(p, START.find((x) => x.id === id).topic))
    popElement(purse.current)
    play('coin')
    step(1)
    timers.current.push(
      setTimeout(() => step(2), 900),
      setTimeout(() => step(3), 1800),
      setTimeout(() => {
        step(undefined)
        play('fanfare')
        react('cheer')
      }, 2700),
    )
  }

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
            <Session profile={profile} steps={run.steps} mode={run.kind} topicId={run.topicId} actions={actions} world={{ react }} onExamDone={(passed) => setProfile((p) => ({ ...p, islands: { ...p.islands, [islandKey(p.level, run.topicId)]: { ...p.islands[islandKey(p.level, run.topicId)], ...(passed ? { examPassedAt: Date.now() } : { examFailedOn: todayKey() }) } } }))} onExit={leave} />
          </div>
        ) : (
          <>
            <header className="island-top">
              <a className="island-back" href="./">
                ← Oyuna dön
              </a>
              <button type="button" className="island-purse" ref={purse} onClick={() => setActive('purse')}>
                <Coins n={coins} />
              </button>
            </header>
            {news && (
              <p className="island-news" role="status">
                {news.coins > 0 && (
                  <span>
                    <Coins n={`+${news.coins}`} /> kazandın!
                  </span>
                )}
                {news.won.map((name) => (
                  <span key={name}>🚩 {name}: bayrağını diktin!</span>
                ))}
                {news.grown.map((name) => (
                  <span key={name}>⭐ {name} büyüdü!</span>
                ))}
              </p>
            )}
            {active === 'welcome' && (
              <section className="island-card in-world" aria-live="polite">
                <h2>🏝️ Adana hoş geldin!</h2>
                {giftOf(profile.village) > 0 ? (
                  <>
                    <p>
                      Şimdiye kadarki emeğin için sana <Coins n={giftOf(profile.village)} /> hediye.{flags.length > 0 && ' Fethettiğin konuların binası da hazır, bayrağıyla birlikte.'}
                    </p>
                    <p>Kurduğun ilk bina bedava. Sarı tabelalardan birine dokun.</p>
                  </>
                ) : (
                  <p>Burada bir hayat kuracaksın. İlk binan bizden: sarı tabelalardan birine dokun ve onu kur.</p>
                )}
                <button type="button" className="btn btn-primary btn-block" onClick={() => setActive(null)}>
                  Başla
                </button>
              </section>
            )}
            {active === 'purse' && (
              <section className="island-card in-world" aria-live="polite">
                <button type="button" className="island-close" aria-label="Kapat" onClick={() => setActive(null)}>
                  ✕
                </button>
                <h2>
                  <Coins n={coins} />
                </h2>
                <p>Her {XP_PER_COIN} XP bir altın eder. Ders, hikâye, rol yapma, sınav ve günün ilk 3 mini oyunu kazandırır.</p>
                <p className="muted">Deneme: istediğin oyuncuyla baştan başla. Şu an saniyede {fps} kare çiziliyor.</p>
                <div className="pip-stages">
                  {[
                    ['new', '🌱 Yeni oyuncu'],
                    ['old', '🧭 Eski oyuncu'],
                  ].map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      className="plot-sign"
                      onClick={() => {
                        timers.current.forEach(clearTimeout)
                        setSite({})
                        setNews(null)
                        setProfile(GUESTS[id]())
                        setActive('welcome')
                      }}
                    >
                      {label}
                    </button>
                  ))}
                  <button type="button" className="plot-sign is-wide" onClick={() => setProfile((p) => awardXp(p, 50 * XP_PER_COIN, 'deneme'))}>
                    Deneme için +50 altın
                  </button>
                </div>
              </section>
            )}
            {active === 'pip' && (
              <section className="island-card in-world" aria-live="polite">
                <button type="button" className="island-close" aria-label="Kapat" onClick={() => setActive(null)}>
                  ✕
                </button>
                <h2>🦜 Pip</h2>
                <p>Pip, sen kelimeleri iyice öğrendikçe büyür. Denemede evrelerini buradan görebilirsin.</p>
                <div className="pip-stages">
                  {PIP_STAGES.map((s) => (
                    <button key={s.id} type="button" className="plot-sign" aria-pressed={stage === s.id} onClick={() => setProfile((p) => ({ ...p, cards: { ...p.cards, ...known(s.strong) } }))}>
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
                <p>Her binanın sınavı burada. Geçersen o binaya bayrağın dikilir. {plots.some((p) => p.step === 4) ? 'Denemede hepsi açık.' : 'Önce bir bina kur.'}</p>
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
            {(plot || active === 'home') && (
              <section className="island-card in-world" aria-live="polite">
                <button type="button" className="island-close" aria-label="Kapat" onClick={() => setActive(null)}>
                  ✕
                </button>
                <h2>
                  {active === 'home' ? '🏠 Senin evin' : `${plot.icon} ${plot.name}`}
                  {plot?.step === 4 && <span className="island-level"> Seviye {plot.level}</span>}
                </h2>
                <p>{active === 'home' ? 'Burası senin evin olacak. Altın kazandıkça büyütüp süsleyeceksin.' : plot.about}</p>
                {plot && plot.step < 4 && (
                  <>
                    <button type="button" className="btn btn-primary btn-block" disabled={plot.step > 0 || price > coins} onClick={() => build(plot.id)}>
                      {plot.step ? (
                        'İnşaat sürüyor…'
                      ) : price ? (
                        <>
                          Kur: <Coins n={price} />
                        </>
                      ) : (
                        '🎁 Kur: ilk bina hediye'
                      )}
                    </button>
                    {!plot.step && price > coins && (
                      <p className="island-need">
                        <Coins n={price - coins} /> daha lazım. Kurduğun binalarda ders yaparak ya da mini oyun oynayarak kazanabilirsin.
                      </p>
                    )}
                  </>
                )}
                {plot?.step === 4 && (
                  <>
                    <div className="island-growth">
                      <span className="island-bar" aria-hidden="true">
                        <span style={{ width: `${plot.next ? Math.min(100, (plot.known / plot.next) * 100) : 100}%` }} />
                      </span>
                      <span>{plot.next ? `${plot.next - plot.known} kelime daha bilirsen büyüyecek` : 'En büyük hâline ulaştı!'}</span>
                    </div>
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
