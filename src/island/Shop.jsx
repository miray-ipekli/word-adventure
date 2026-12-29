// The shop of decorations, the bar while one is being placed, and the card of one that stands on the island.
// Their English names are words to learn too: a tap reads them aloud.
import { useState } from 'react'
import { ALL_DECOR, DECOR, DECOR_GROUPS, DECOR_MAX, decorKind, onSale, shelf, standing, stored } from '../lib/decor.js'
import { useT } from '../lib/i18n.js'
import { play } from '../lib/sound.js'
import { Card, Coins } from './Island.jsx'

export function DecorPic({ kind }) {
  const i = ALL_DECOR.findIndex((d) => d.id === kind)
  return <span className="decor-pic" aria-hidden="true" style={{ '--col': i % 6, '--row': Math.floor(i / 6) }} />
}

const Name = ({ d }) => (
  <>
    <strong lang="en">{d.en}</strong>
    <small lang="tr">{d.tr}</small>
  </>
)

// How far the shelf is, and what waits at its end.
function Shelf({ prize, all, have, won }) {
  const t = useT()
  return (
    <div className="shop-set">
      <DecorPic kind={prize.id} />
      <div>
        {won ? t('Shelf complete! The prize is yours:') : t('Collect the whole shelf and get:')} <b lang="en">{prize.en}</b> <small lang="tr">{prize.tr}</small>
        {!won && (
          <>
            <progress value={have.size} max={all} aria-hidden="true" />
            <small>{t('{n} of {all} collected', { n: have.size, all })}</small>
          </>
        )}
      </div>
    </div>
  )
}

export function Shop({ profile, coins, onClose, onBuy, onTake, onSay }) {
  const t = useT()
  const [tab, setTab] = useState(DECOR_GROUPS[0].id)
  const [note, setNote] = useState(null)
  const kept = stored(profile)
  const groups = DECOR_GROUPS.filter((g) => DECOR.some((d) => d.group === g.id && onSale(d)))
  const full = standing(profile).length >= DECOR_MAX
  const open = tab === 'stored' && !kept.length ? DECOR_GROUPS[0].id : tab
  const set = open === 'stored' ? null : shelf(profile, open)
  const show = (id) => {
    play('tap')
    setNote(null)
    setTab(id)
  }
  const choose = (d, take) => {
    onSay(d.en)
    if (full) return setNote(t('Your island is full. Put something away first.'))
    if (!take && d.price > coins) return setNote(t('Still missing: {n} coins for {name}.', { n: d.price - coins, name: t.lang === 'tr' ? d.tr : d.en }))
    play('tap')
    take ? onTake(take) : onBuy(d.id)
  }
  return (
    <Card title={<>🛒 {t('Decorate')} <Coins n={coins} /></>} onClose={onClose} className="is-shop">
      <div className="shop-tabs">
        {groups.map((g) => (
          <button key={g.id} type="button" aria-pressed={open === g.id} onClick={() => show(g.id)}>
            {t(g.name)}
          </button>
        ))}
        {kept.length > 0 && (
          <button type="button" aria-pressed={open === 'stored'} onClick={() => show('stored')}>
            {t('Storage: {n}', { n: kept.length })}
          </button>
        )}
      </div>
      {note && (
        <p className="island-need" role="status">
          {note}
        </p>
      )}
      {set && <Shelf {...set} />}
      <ul className="shop-items">
        {open === 'stored'
          ? kept.map((x) => (
              <li key={x.id}>
                <button type="button" onClick={() => choose(decorKind(x.kind), x)}>
                  <DecorPic kind={x.kind} />
                  <Name d={decorKind(x.kind)} />
                </button>
              </li>
            ))
          : DECOR.filter((d) => d.group === open).map((d) => (
              <li key={d.id}>
                <button type="button" className={d.price > coins ? 'is-dear' : ''} onClick={() => choose(d)}>
                  <DecorPic kind={d.id} />
                  <Name d={d} />
                  <Coins n={d.price} />
                  {set.have.has(d.id) && (
                    <span className="shop-has" role="img" aria-label={t('You have this one.')}>
                      ✓
                    </span>
                  )}
                </button>
              </li>
            ))}
      </ul>
    </Card>
  )
}

export function PlaceBar({ kind, isNew, fits, overgrown, onTurn, onPut, onCancel }) {
  const t = useT()
  const d = decorKind(kind)
  return (
    <section className="island-card in-world place-bar">
      <DecorPic kind={kind} />
      <h2>
        <span lang="en">{d.en}</span> {isNew && <Coins n={d.price} />}
      </h2>
      <p className={fits ? '' : 'is-bad'} role="status">
        {overgrown ? t('Something wild is in the way. Clear it first or tap another place.') : !fits ? t('It does not fit here. Tap another place.') : d.sea ? t('Tap the sea to choose a place.') : t('Tap the ground to choose a place.')}
      </p>
      <div className="place-actions">
        <button type="button" className="btn" onClick={onCancel}>
          {t('Cancel')}
        </button>
        <button type="button" className="btn" onClick={onTurn}>
          <span aria-hidden="true">↻</span> {t('Turn')}
        </button>
        <button type="button" className="btn btn-primary" disabled={!fits} onClick={onPut}>
          {t('Put it here')}
        </button>
      </div>
    </section>
  )
}

export function DecorCard({ kind, children, onClose, onMove, onStore, onSay }) {
  const t = useT()
  const d = decorKind(kind)
  return (
    <Card title="" onClose={onClose}>
      <div className="decor-head">
        <DecorPic kind={kind} />
        <div>
          <h2 lang="en">
            {d.en}{' '}
            <button type="button" className="speaker" aria-label={t('Listen')} onClick={() => onSay(d.en)}>
              🔊
            </button>
          </h2>
          <span lang="tr">{d.tr}</span>
        </div>
      </div>
      {children}
      <div className="pip-stages">
        <button type="button" className="plot-sign" onClick={onMove}>
          <span aria-hidden="true">✋</span> {t('Move')}
        </button>
        <button type="button" className="plot-sign" onClick={onStore}>
          <span aria-hidden="true">📦</span> {t('Put it away')}
        </button>
      </div>
    </Card>
  )
}
