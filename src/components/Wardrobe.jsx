import { Component, lazy, Suspense, useState } from 'react'
import { changeLook, linesOf, LOOK, LOOK_TABS, randomLook, readLook } from '../lib/look.js'
import { goalOf, owns, PRICED } from '../lib/wardrobe.js'
import { play } from '../lib/sound.js'
import { useT } from '../lib/i18n.js'
import HeroPicture from './HeroPicture.jsx'

const LOOK_HATS = LOOK.find((l) => l.id === 'hat').parts
const HeroStage = lazy(() => import('../island/HeroStage.jsx'))

// What the small picture of a choice shows.
const SHOWS = { mood: 'near', face: 'near', hair: 'hair', hat: 'face', back: 'back', shoes: 'feet' }

// Without 3D the rest of the wardrobe still works.
class Mirror extends Component {
  state = { failed: false }
  static getDerivedStateFromError = () => ({ failed: true })
  render() {
    return this.state.failed ? <div className="hero-stage is-plain">🙂</div> : this.props.children
  }
}

// Dresses the explorer's own character. Every piece shows its English word, so the clothes teach too.
// Special pieces only show when `profile` owns them; with `shop` the others can be tried on too.
// `big` puts the character in the middle, in front of the colour `stage`.
export default function Wardrobe({ look, onChange, profile, shop = false, start = 'face', big = false, stage }) {
  const t = useT()
  const [tab, setTab] = useState(start)
  const now = readLook(look)
  const set = (text) => {
    play('tap')
    onChange(text)
  }
  return (
    <div className={`wardrobe ${big ? 'is-big' : ''}`}>
      <div className="wardrobe-mirror" style={stage ? { '--stage': stage } : undefined}>
        <Mirror>
          <Suspense fallback={<div className="hero-stage" />}>
            <HeroStage look={look} back={now.back} near={tab === 'face' || tab === 'hair'} />
          </Suspense>
        </Mirror>
        <button type="button" className="btn btn-small wardrobe-dice" onClick={() => set(randomLook(Math.random, (part) => owns(profile, part)))}>
          <span aria-hidden="true">🎲</span> {t('Surprise me')}
        </button>
      </div>
      <div className="wardrobe-side">
        <div className="wardrobe-tabs" role="tablist" aria-label={t('My character')}>
          {LOOK_TABS.map((x) => (
            <button key={x.id} type="button" role="tab" aria-selected={x.id === tab} className={x.id === tab ? 'is-on' : ''} onClick={() => (play('tap'), setTab(x.id))}>
              <span aria-hidden="true">{x.icon}</span> {t(x.name)}
            </button>
          ))}
        </div>
        <div className="wardrobe-lines" role="tabpanel">
          {linesOf(tab).map((line) => (
            <div key={line.id} role="radiogroup" aria-label={t(line.name)}>
              <h3>{t(line.name)}</h3>
              <div className={line.colors ? 'wardrobe-colors' : 'wardrobe-parts'}>
                {(line.colors ?? line.names).map((item, n) => {
                  const on = now[line.id] === n
                  const part = line.parts?.[n]
                  const locked = !!part && !owns(profile, part)
                  if (locked && !shop) return null
                  const goal = locked && goalOf(profile, part)
                  // a new hairstyle has to be seen: the headscarf comes off, and the pictures are without hats
                  const bare = line.id === 'hair' && LOOK_HATS[now.hat] === 'hat_scarf' ? changeLook(look, 'hat', 0) : look
                  const next = changeLook(bare, line.id, n)
                  return line.colors ? (
                    <button key={item} type="button" role="radio" aria-checked={on} aria-label={`${t(line.name)} ${n + 1}`} className={`color-dot ${on ? 'is-on' : ''}`} style={{ background: item }} onClick={() => set(next)} />
                  ) : (
                    <button key={item} type="button" role="radio" aria-checked={on} aria-label={t(item)} className={`wardrobe-part ${on ? 'is-on' : ''} ${locked ? 'is-locked' : ''}`} onClick={() => set(next)}>
                      <HeroPicture look={line.id === 'hair' ? changeLook(next, 'hat', 0) : next} kind={SHOWS[line.id] ?? 'body'} />
                      <b lang="en">{item}</b>
                      {t(item) !== item && <small>{t(item)}</small>}
                      {locked && <span className="wardrobe-lock">{goal ? `🎯 ${goal.have}/${goal.need}` : `🪙 ${PRICED[part]}`}</span>}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
