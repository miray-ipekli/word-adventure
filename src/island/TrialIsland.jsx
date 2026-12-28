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
import { buildOn, coinsOf, giftOf, growth, hasFlag, isBuilt, layout, nextPrice, openRegions, REGIONS, startVillage, XP_PER_COIN } from '../lib/village.js'
import { ALL_ITEMS, TOPICS } from '../data/topics.js'
import { BUILDINGS, LAND_NAMES } from './buildings.js'
import IslandWorld from './IslandWorld.jsx'
import './island.css'

// The topics the trial explorers picked.
const PICKED = ['food', 'tech', 'nature', 'animals', 'school']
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

// Easy words of topics that were not picked; the first `strong` of them well enough to make Pip grow.
const known = (strong) => Object.fromEntries(ALL_ITEMS.filter((w) => w.level === 'beginner' && !PICKED.includes(w.topic)).slice(0, 90).map((w, i) => [w.id, { box: i < strong ? 6 : 1, due: Date.now() + 9e9, lapses: 0, right: 6, wrong: 0, focus: false, at: 1 }]))
const cafeWords = () => ALL_ITEMS.filter((w) => w.topic === 'food' && w.level === 'intermediate' && !w.easy).slice(0, 14)
const player = () => newProgress({ id: 'deneme', name: 'Deneme', avatar: '🦊', color: '#4FA3F7', level: 'intermediate', topics: PICKED, lang: 'tr' })
// Explorers to try the island with: one who starts today, one who played on the old map before, and one
// who conquered everything there.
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
  all: () => startVillage(awardXp({ ...player(), cards: known(90), islands: Object.fromEntries(TOPICS.map((t) => [`intermediate:${t.id}`, { examPassedAt: 1 }])) }, 9000, 'deneme')),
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
  const [choice, setChoice] = useState(null) // the topic picked for an empty plot
  const [look, setLook] = useState(null) // the land the camera flies to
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
  const places = layout(profile)
  // A new land shows itself when the building that opens it is finished.
  const opened = openRegions(profile)
  const shownLands = useRef(opened)
  if (!Object.values(site).some(Boolean)) shownLands.current = opened
  const open = shownLands.current
  const now = REGIONS.filter((r) => open.includes(r.id)).flatMap((r) =>
    r.plots.map((id) => {
      const topic = places[id]
      return topic ? { id, topic, ...BUILDINGS[topic], step: site[id] ?? 4, ...growth(profile, topic) } : { id, step: 0, name: 'Boş arsa' }
    }),
  )
  const seenLands = useRef(open.length)
  useEffect(() => {
    if (open.length > seenLands.current) {
      const id = open.at(-1)
      later(500, () => setLook({ id }))
      setNews({ coins: 0, grown: [], won: [], land: LAND_NAMES[id] })
      later(8000, () => setNews(null))
    }
    seenLands.current = open.length
  }, [open.length])
  // Nothing on the island changes behind an open lesson: buildings grow when the explorer comes back.
  const before = useRef(null)
  if (!run || !before.current) before.current = now
  const plots = run ? before.current : now
  const flags = now.filter((p) => p.topic && hasFlag(profile, p.topic)).map((p) => p.id)
  const plot = plots.find((p) => p.id === active)
  const topicsLeft = TOPICS.filter((t) => !isBuilt(profile, t.id)).map((t) => t.id)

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

  const build = (id, topic) => {
    if (!topic || site[id] || price > coins) return
    const step = (n) => setSite((s) => ({ ...s, [id]: n }))
    setProfile((p) => buildOn(p, topic, id))
    setChoice(null)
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
          open={open}
          look={look}
          onMist={(id) => !run && setActive(`mist-${id}`)}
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
          onPlot={(id) => {
            if (run) return
            setChoice(null)
            setActive(id)
          }}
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
                {news.land && <span>🌤️ Sis kalktı: {news.land} açıldı!</span>}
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
                    ['all', '🏆 Bütün ada'],
                  ].map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      className="plot-sign"
                      onClick={() => {
                        timers.current.forEach(clearTimeout)
                        setSite({})
                        setLook(null)
                        seenLands.current = 4
                        setNews(null)
                        setProfile(GUESTS[id]())
                        setActive('welcome')
                      }}
                    >
                      {label}
                    </button>
                  ))}
                  <button type="button" className="plot-sign" onClick={() => setProfile((p) => awardXp(p, 50 * XP_PER_COIN, 'deneme'))}>
                    +50 altın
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
            {open.length > 1 && !active && (
              <nav className="island-lands" aria-label="Bölgeler">
                {open.map((id) => (
                  <button key={id} type="button" className="plot-sign" aria-label={LAND_NAMES[id]} onClick={() => setLook({ id })}>
                    {LAND_NAMES[id].split(' ')[0]}
                  </button>
                ))}
              </nav>
            )}
            {active?.startsWith('mist-') && (
              <section className="island-card in-world" aria-live="polite">
                <button type="button" className="island-close" aria-label="Kapat" onClick={() => setActive(null)}>
                  ✕
                </button>
                <h2>☁️ {LAND_NAMES[active.slice(5)]}</h2>
                <p>Burası henüz sisin altında. {REGIONS.find((r) => r.id === active.slice(5)).opens - Object.keys(places).length} bina daha kurunca sis kalkacak ve yeni arsalar açılacak.</p>
              </section>
            )}
            {(plot || active === 'home') && (
              <section className="island-card in-world" aria-live="polite">
                <button type="button" className="island-close" aria-label="Kapat" onClick={() => setActive(null)}>
                  ✕
                </button>
                <h2>
                  {active === 'home' ? '🏠 Senin evin' : `${plot.icon ?? '🔨'} ${plot.name}`}
                  {plot?.step === 4 && <span className="island-level"> Seviye {plot.level}</span>}
                </h2>
                <p>{active === 'home' ? 'Burası senin evin olacak. Altın kazandıkça büyütüp süsleyeceksin.' : plot.topic ? `${plot.words} kelimeleri burada.` : 'Buraya ne kuralım?'}</p>
                {plot && plot.step < 4 && (
                  <>
                    {!plot.step && (
                      <div className="island-choice">
                        {[
                          ['Seçtiğin konular', topicsLeft.filter((id) => profile.topics.includes(id))],
                          ['Diğer konular', topicsLeft.filter((id) => !profile.topics.includes(id))],
                        ].map(
                          ([title, ids]) =>
                            ids.length > 0 && (
                              <div key={title} role="group" aria-label={title}>
                                <h3>{title}</h3>
                                {ids.map((id) => (
                                  <button key={id} type="button" className="plot-sign" aria-pressed={choice === id} onClick={() => setChoice(id)}>
                                    <span aria-hidden="true">{BUILDINGS[id].icon}</span> {BUILDINGS[id].name}
                                  </button>
                                ))}
                              </div>
                            ),
                        )}
                      </div>
                    )}
                    {choice && !plot.step && <p>{BUILDINGS[choice].words} kelimeleri burada olacak.</p>}
                    <button type="button" className="btn btn-primary btn-block" disabled={plot.step > 0 || price > coins || !choice} onClick={() => build(plot.id, choice)}>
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
