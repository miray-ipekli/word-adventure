// The trial of the new 3D island. Opens only at the address ending in #ada, saves nothing, and is
// not part of the game yet.
import { useEffect, useRef, useState } from 'react'
import IslandWorld from './IslandWorld.jsx'
import './island.css'

const START = [
  { id: 'p1', model: 'market', step: 4, icon: '☕', name: 'Kafe', about: 'Yemek ve içecek kelimeleri burada öğrenilecek.' },
  { id: 'p2', model: 'blacksmith', step: 4, icon: '🛠️', name: 'Atölye', about: 'Teknoloji kelimeleri burada öğrenilecek.' },
  { id: 'p3', model: 'lumbermill', step: 4, icon: '🌲', name: 'Orman evi', about: 'Doğa ve hava kelimeleri burada öğrenilecek.' },
  { id: 'p4', model: 'windmill', step: 0, icon: '🐄', name: 'Çiftlik', about: 'Hayvan kelimeleri burada öğrenilecek.' },
  { id: 'p5', model: 'home_B', step: 0, icon: '🏫', name: 'Okul', about: 'Okul kelimeleri burada öğrenilecek.' },
]

export default function TrialIsland() {
  const [plots, setPlots] = useState(START)
  const [active, setActive] = useState(null)
  const [cheer, setCheer] = useState(-9999)
  const [fps, setFps] = useState(0)
  const [ready, setReady] = useState(false)
  const timers = useRef([])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  const plot = plots.find((p) => p.id === active)
  const build = (id) => {
    const step = (n) => setPlots((all) => all.map((p) => (p.id === id ? { ...p, step: n } : p)))
    step(1)
    timers.current.push(
      setTimeout(() => step(2), 900),
      setTimeout(() => step(3), 1800),
      setTimeout(() => {
        step(4)
        setCheer(performance.now())
      }, 2700),
    )
  }

  return (
    <div className="island-trial">
      <IslandWorld
        plots={plots}
        active={active}
        onPlot={setActive}
        onPip={() => setCheer(performance.now())}
        cheer={cheer}
        ready={ready}
        onReady={() => setReady(true)}
        onFps={(n, info) => {
          setFps(n)
          window.__island = { fps: n, calls: info.calls, triangles: info.triangles }
        }}
      />
      {!ready && <p className="island-loading">Ada hazırlanıyor…</p>}
      <header className="island-top">
        <a className="island-back" href="./">
          ← Oyuna dön
        </a>
        <span className="island-note">
          Deneme adası <span className="tabular">· saniyede {fps} kare</span>
        </span>
      </header>
      {active && (
        <section className="island-card" aria-live="polite">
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
        </section>
      )}
    </div>
  )
}
