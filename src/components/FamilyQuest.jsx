import { useState } from 'react'
import { collection, daysLeft, pieceOf, weekStatus, wonWeeks } from '../lib/family.js'
import { play } from '../lib/sound.js'
import { useT } from '../lib/i18n.js'
import { Avatar } from './Pickers.jsx'
import Confetti from './Confetti.jsx'
import Modal from './Modal.jsx'

// The family's weekly goal on the map: one bar everyone fills, and the shared collection.
export default function FamilyQuest({ cards, won, onWonSeen }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const week = weekStatus(cards)
  const count = wonWeeks(cards).length
  const reached = week.reached || wonWeeks(cards).includes(week.week)
  const left = daysLeft()
  const close = () => {
    setOpen(false)
    onWonSeen()
  }

  return (
    <article className={`quest sticker quest-family ${reached ? 'is-won' : ''}`}>
      <div className="quest-head">
        <span className="quest-icon" aria-hidden="true">
          🏴‍☠️
        </span>
        <div>
          <h3>{t('Family quest')}</h3>
          <p className="muted">
            {reached
              ? t('Goal reached! A new goal starts on Monday.')
              : week.members.length
                ? t.plural(left, 'Fill the bar together. {n} day left.', 'Fill the bar together. {n} days left.')
                : t('Nobody has played this week yet. Be the first!')}
          </p>
        </div>
      </div>
      <div
        className="family-bar"
        role="progressbar"
        aria-label={t('Family quest')}
        aria-valuemin={0}
        aria-valuemax={week.goal}
        aria-valuenow={Math.min(week.total, week.goal)}
      >
        {week.members.map((m) => (
          <span key={m.id} style={{ width: `${(m.xp / Math.max(week.goal, week.total)) * 100}%`, background: m.color }} />
        ))}
      </div>
      <strong className="family-total tabular">
        {week.total} / {week.goal} XP
      </strong>
      {week.members.length > 0 && (
        <ul className="family-members">
          {week.members.map((m) => (
            <li key={m.id}>
              <Avatar avatar={m.avatar} color={m.color} size={34} />
              <span className="family-name">{m.name}</span>
              <span className="tabular">{m.xp} XP</span>
            </li>
          ))}
        </ul>
      )}
      <button
        type="button"
        className="btn btn-ghost btn-small"
        onClick={() => {
          play('tap')
          setOpen(true)
        }}
      >
        {t('Family treasures: {n}', { n: count })}
      </button>

      {(open || won) && (
        <Modal onClose={close} label={t('Family treasures')}>
          {won && <Confetti />}
          <div className="chest-dialog">
            {won ? (
              <>
                <div className="big-icon" aria-hidden="true">
                  {pieceOf(count)?.icon}
                </div>
                <h2 className="title-lg">{t('You did it together!')}</h2>
                <p>{t('The family reached the weekly goal and found: {piece}', { piece: t(pieceOf(count)?.name ?? '') })}</p>
              </>
            ) : (
              <>
                <h2 className="title-lg">{t('Family treasures')}</h2>
                <p className="muted">{t('Every week you reach the goal together, you find a new piece.')}</p>
              </>
            )}
            <ul className="family-pieces">
              {collection(count).map((p) => (
                <li key={p.name} className={p.found ? 'is-found' : ''}>
                  <span aria-hidden="true">{p.found ? p.icon : '?'}</span>
                  <small>{p.found ? t(p.name) : '···'}</small>
                  {p.found > 1 && <b className="tabular">×{p.found}</b>}
                </li>
              ))}
            </ul>
            <button type="button" className="btn btn-primary" onClick={close}>
              {won ? t('Hooray!') : t('Close')}
            </button>
          </div>
        </Modal>
      )}
    </article>
  )
}
