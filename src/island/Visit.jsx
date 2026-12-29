// Visits in the family: the list of islands, the walk over the island of somebody else, and the presents.
// On a visit nothing can be changed: a tap tells the English name of a thing, and three questions about what
// stands there earn the right to leave a present.
import { useEffect, useRef, useState } from 'react'
import { Avatar } from '../components/Pickers.jsx'
import { loadIsland, sendGift } from '../lib/cloud.js'
import { decorKind } from '../lib/decor.js'
import { useT } from '../lib/i18n.js'
import { todayKey } from '../lib/progress.js'
import { play } from '../lib/sound.js'
import { stopSpeaking } from '../lib/speech.js'
import { GIFT_COINS, VISIT_COINS } from '../lib/village.js'
import { heartsOf, levelAt, PRESENTS, presentOf, QUESTIONS, visitQuestions, wentTo } from '../lib/visit.js'
import { BUILDINGS } from './buildings.js'
import { Card, Coins } from './Island.jsx'
import { DecorPic } from './Shop.jsx'

const SHOW_RIGHT = 1100
const SHOW_WRONG = 2400 // long enough to read the right answer
const MOST = 30 // islands in the list

const Hearts = ({ n }) => {
  const t = useT()
  return (
    <span className="visit-hearts tabular" role="img" aria-label={t.plural(n, '{n} heart', '{n} hearts')}>
      💛 {n}
    </span>
  )
}

// Below the family quest: whose island can be visited.
export function VisitList({ profile, family, onVisit }) {
  const t = useT()
  const others = family.filter((c) => c.id !== profile.id).slice(0, MOST)
  const [views, setViews] = useState({}) // undefined: still loading, null: closed, 'offline'
  useEffect(() => {
    let here = true
    for (const { id } of others)
      loadIsland(id)
        .catch(() => 'offline')
        .then((view) => here && setViews((v) => ({ ...v, [id]: view })))
    return () => {
      here = false
    }
  }, [others.map((c) => c.id).join()])
  return (
    <section className="visit-list">
      <h3>{t('Visit an island')}</h3>
      <p className="muted">
        {t('Your island:')} <Hearts n={heartsOf(profile)} />
      </p>
      {!others.length && <p>{t('Nobody else is here yet. New explorers show up on the start screen.')}</p>}
      <ul className="island-quests">
        {others.map((c) => {
          const view = views[c.id]
          const open = view && view !== 'offline'
          const n = open ? Object.keys(view.plots).length : 0
          return (
            <li key={c.id}>
              <Avatar avatar={c.avatar} color={c.color} size={40} />
              <div>
                <strong>{c.name}</strong>
                <span className="muted">
                  {open ? (
                    <>
                      <Hearts n={view.hearts} /> · {t.plural(n, '{n} building', '{n} buildings')}
                      {wentTo(profile, c.id) && ` · ${t('Present brought today')} ✓`}
                    </>
                  ) : view === undefined ? (
                    t('One moment…')
                  ) : view === 'offline' ? (
                    t('Cannot be reached right now')
                  ) : (
                    t('Not open for visits')
                  )}
                </span>
              </div>
              {open && (
                <button type="button" className="btn btn-small btn-primary" aria-label={t('Visit {name}', { name: c.name })} onClick={() => onVisit({ id: c.id, name: c.name, avatar: c.avatar, color: c.color, view })}>
                  {t('Visit')}
                </button>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

// The buildings of a view, the way the 3D island draws its plots.
export const guestPlots = (t, view) => Object.values(view.plots).map((p) => ({ ...BUILDINGS[p.topic], ...p, name: t(BUILDINGS[p.topic].name), step: 4, level: levelAt(p.stage) }))

// What a tap on the island of somebody else tells about: `seen` is a kind of decoration or the name of a building.
function Seen({ seen, onSay, onClose }) {
  const t = useT()
  const d = seen.kind && decorKind(seen.kind)
  const en = d ? d.en : seen.name
  const other = d ? d.tr : (seen.tr ?? t(seen.name))
  useEffect(() => {
    onSay(en)
  }, [en])
  return (
    <Card title="" onClose={onClose}>
      <div className="decor-head">
        {d ? <DecorPic kind={d.id} /> : <span className="visit-icon" aria-hidden="true">{seen.icon}</span>}
        <div>
          <h2 lang="en">
            {en}{' '}
            <button type="button" className="speaker" aria-label={t('Listen')} onClick={() => onSay(en)}>
              🔊
            </button>
          </h2>
          {other !== en && <span lang="tr">{other}</span>}
        </div>
      </div>
    </Card>
  )
}

function Quiz({ view, onSay, onDone, onClose }) {
  const t = useT()
  const [left, setLeft] = useState(() => visitQuestions(view))
  const [picked, setPicked] = useState(null)
  const later = useRef(null)
  useEffect(
    () => () => {
      clearTimeout(later.current)
      stopSpeaking()
    },
    [],
  )
  const { word, options } = left[0]
  const choose = (o) => {
    if (picked) return
    const right = o.id === word.id
    setPicked(o.id)
    play(right ? 'correct' : 'wrong')
    onSay(word.en)
    later.current = setTimeout(
      () => {
        setPicked(null)
        // a wrong one is asked again at the end
        const rest = right ? left.slice(1) : [...left.slice(1), left[0]]
        if (rest.length) setLeft(rest)
        else onDone()
      },
      right ? SHOW_RIGHT : SHOW_WRONG,
    )
  }
  return (
    <Card title={t('What is this called?')} onClose={onClose}>
      <p className="muted tabular">
        {QUESTIONS - left.length + 1}/{QUESTIONS}
      </p>
      <DecorPic kind={word.id} />
      <div className="meal-choices visit-choices" lang="en">
        {options.map((o) => (
          <button key={o.id} type="button" className={`meal-choice ${picked ? (o.id === word.id ? 'is-right' : o.id === picked ? 'is-wrong' : 'is-dim') : ''}`} aria-disabled={!!picked} onClick={() => choose(o)}>
            {o.en}
          </button>
        ))}
      </div>
      <p className="meal-note" role="status">
        {picked && picked !== word.id && (
          <>
            <b lang="en">{word.en}</b> = <span lang="tr">{word.tr}</span>
          </>
        )}
      </p>
    </Card>
  )
}

function GiveCard({ guest, onSay, onSend, onClose }) {
  const t = useT()
  const [state, setState] = useState('') // '', 'busy' or 'failed'
  const give = async (kind) => {
    if (state === 'busy') return
    setState('busy')
    onSay(presentOf(kind).en)
    try {
      await onSend(kind)
    } catch {
      setState('failed')
    }
  }
  return (
    <Card title={`🎁 ${t('Pick a present for {name}', { name: guest.name })}`} onClose={onClose}>
      <div className="visit-gifts">
        {PRESENTS.map((p) => (
          <button key={p.id} type="button" className="meal-choice" aria-disabled={state === 'busy'} onClick={() => give(p.id)}>
            <span aria-hidden="true">{p.icon}</span>
            <span lang="en">{p.en}</span>
          </button>
        ))}
      </div>
      <p className="meal-note" role="status">
        {state === 'busy' ? t('One moment…') : state === 'failed' ? t('The present could not be sent. Check the internet and try again.') : ''}
      </p>
    </Card>
  )
}

// Everything over the island during a visit. `seen` is what was tapped last, `flat` stands for no 3D.
export function Visit({ profile, guest, seen, onSeen, flat, onSay, onGave, onLeave }) {
  const t = useT()
  const [step, setStep] = useState('hello')
  const [given, setGiven] = useState(null)
  const went = wentTo(profile, guest.id)
  const send = async (kind) => {
    const day = todayKey()
    await sendGift(guest.id, profile.id, day, kind)
    setGiven(kind)
    setStep('thanks')
    onGave(day)
  }
  const kinds = [...new Set(guest.view.decor.map((d) => d.kind))]
  return (
    <>
      <header className="island-top">
        <p className="island-who is-guest">
          <Avatar avatar={guest.avatar} color={guest.color} size={36} />
          <span>{t('Island of {name}', { name: guest.name })}</span>
        </p>
        <p className="island-purse">
          <Hearts n={guest.view.hearts + (given ? 1 : 0)} />
        </p>
      </header>
      {flat && (
        <main className="flat-island">
          <section>
            {Object.values(guest.view.plots).map((p) => (
              <button key={p.id} type="button" className="plot-sign" onClick={() => onSeen({ name: BUILDINGS[p.topic].name, icon: BUILDINGS[p.topic].icon })}>
                <span aria-hidden="true">{BUILDINGS[p.topic].icon}</span> {t(BUILDINGS[p.topic].name)}
              </button>
            ))}
            {kinds.map((kind) => (
              <button key={kind} type="button" className="plot-sign" onClick={() => onSeen({ kind })}>
                {t.lang === 'tr' ? decorKind(kind).tr : decorKind(kind).en}
              </button>
            ))}
          </section>
        </main>
      )}
      {step === 'quiz' ? (
        <Quiz view={guest.view} onSay={onSay} onDone={() => (play('fanfare'), setStep('give'))} onClose={() => setStep('look')} />
      ) : step === 'give' ? (
        <GiveCard guest={guest} onSay={onSay} onSend={send} onClose={() => setStep('look')} />
      ) : step === 'thanks' ? (
        <Card title={`${presentOf(given).icon} ${t('{name} will be happy!', { name: guest.name })}`} onClose={() => setStep('look')}>
          <p>
            {t('Your present is on its way. For you:')} <Coins n={`+${VISIT_COINS}`} />
          </p>
          <button type="button" className="btn btn-primary btn-block" onClick={onLeave}>
            {t('Back to my island')}
          </button>
        </Card>
      ) : seen ? (
        <Seen key={seen.kind ?? seen.name} seen={seen} onSay={onSay} onClose={() => onSeen(null)} />
      ) : (
        <div className="island-dock visit-dock">
          <p className="visit-hint">{t('Look around and tap things to hear their names.')}</p>
          <div>
            <button type="button" className="btn" onClick={onLeave}>
              {t('Back to my island')}
            </button>
            {went ? (
              <span className="visit-hint">✓ {t('Present brought today')}</span>
            ) : (
              <button type="button" className="btn btn-primary" onClick={() => (play('tap'), setStep('quiz'))}>
                <span aria-hidden="true">🎁</span> {t('Bring a present')}
              </button>
            )}
          </div>
        </div>
      )}
    </>
  )
}

// What the others brought since the last time. `presents` is a list of { from, day, kind }.
export function PresentsCard({ presents, family, onSay, onClose }) {
  const t = useT()
  return (
    <Card title={`🎁 ${t('You had visitors!')}`} onClose={onClose}>
      <ul className="island-quests">
        {presents.map((g) => {
          const who = family.find((c) => c.id === g.from)
          const what = presentOf(g.kind)
          return (
            <li key={g.from + g.day}>
              <span aria-hidden="true">{what.icon}</span>
              <div>
                <strong>{who?.name}</strong>
                <span>
                  <b lang="en">{what.en}</b> <small lang="tr">{what.tr}</small>
                </span>
              </div>
              <button type="button" className="speaker" aria-label={t('Listen')} onClick={() => onSay(what.en)}>
                🔊
              </button>
            </li>
          )
        })}
      </ul>
      <p>
        {t('Every present is a heart for your island.')} <Coins n={`+${presents.length * GIFT_COINS}`} />
      </p>
      <button type="button" className="btn btn-primary btn-block" onClick={onClose}>
        {t('Hooray!')}
      </button>
    </Card>
  )
}
