// The trial of the new 3D island. Opens only at the address ending in #ada and is not part of the game
// yet. The lessons are the real ones, but with a made-up explorer that lives only while the page is open:
// nothing is saved, on this device or in the cloud.
import { useEffect, useRef, useState } from 'react'
import Session from '../components/Session.jsx'
import { LangRoot } from '../lib/i18n.js'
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

// The guest already knows the easy words, so Pip is the captain that stands on the island.
const known = () => Object.fromEntries(ALL_ITEMS.filter((w) => w.level === 'beginner').slice(0, 90).map((w) => [w.id, { box: 6, due: Date.now() + 9e9, lapses: 0, right: 6, wrong: 0, focus: false, at: 1 }]))
const guest = () => ({ ...newProgress({ id: 'deneme', name: 'Deneme', avatar: '🦊', color: '#4FA3F7', level: 'intermediate', topics: START.map((p) => p.topic), lang: 'tr' }), cards: known() })

export default function TrialIsland() {
  const [profile, setProfile] = useState(guest)
  const [plots, setPlots] = useState(START)
  const [active, setActive] = useState(null)
  const [run, setRun] = useState(null)
  const [moment, setMoment] = useState({ mood: 'idle', say: null, at: -9999, n: 0 })
  const [fps, setFps] = useState(0)
  const [ready, setReady] = useState(false)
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

  const learn = () => {
    setRun({ plot: plot.id, topicId: plot.topic, steps: buildSession(profile, { mode: 'island', topicId: plot.topic, caps }) })
    setActive(null)
  }

  const setCard = (id, change) => setProfile((p) => ({ ...p, cards: { ...p.cards, [id]: change(p.cards[id]) } }))
  const actions = {
    answer: (id, correct) => setCard(id, (c) => applyAnswer(c, correct)),
    discover: (id, known) => setCard(id, () => discoverCard(known)),
    star: (id) => setProfile((p) => ({ ...p, starred: { ...p.starred, [id]: { on: !isStarred(p, id), at: Date.now() } } })),
    xp: (amount) => setProfile((p) => awardXp(p, amount, 'deneme')),
  }

  return (
    <LangRoot lang="tr">
      <div className={`island-trial ${run ? 'is-lesson' : ''}`}>
        <IslandWorld
          plots={plots}
          active={active}
          visit={run?.plot ?? null}
          moment={moment}
          onPlot={(id) => !run && setActive(id)}
          onPip={() => react('cheer')}
          ready={ready}
          onReady={() => setReady(true)}
          onFps={(n, info) => {
            setFps(n)
            window.__island = { fps: n, calls: info.calls, triangles: info.triangles }
          }}
        />
        {!ready && <p className="island-loading">Ada hazırlanıyor…</p>}
        {run ? (
          <div className="in-world">
            <Session profile={profile} steps={run.steps} mode="island" topicId={run.topicId} actions={actions} world={{ react }} onExit={() => setRun(null)} />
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
            {active && (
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
                  <button type="button" className="btn btn-primary btn-block" onClick={learn}>
                    Derse başla
                  </button>
                )}
              </section>
            )}
          </>
        )}
      </div>
    </LangRoot>
  )
}
