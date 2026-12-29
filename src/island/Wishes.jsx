// What the residents wish for today: the bubble on the card of their building, the rows on the quest card,
// and the present of a full friendship.
import { useState } from 'react'
import Glossed from '../components/Glossed.jsx'
import { decorKind } from '../lib/decor.js'
import { useT } from '../lib/i18n.js'
import { hearts, HEARTS, RESIDENTS, wishText } from '../lib/residents.js'
import { Card, Coins } from './Island.jsx'
import { DecorPic } from './Shop.jsx'

const ACTIONS = { lesson: 'Start the lesson', story: 'Listen to the story', talk: 'Start the role-play', game: 'Play now', decor: 'Put it up' }

export function Hearts({ profile, topic }) {
  const t = useT()
  const n = hearts(profile, topic)
  return (
    <span className="hearts" role="img" aria-label={t('Friendship: {n} of {all}', { n, all: HEARTS })}>
      {Array.from({ length: HEARTS }, (_, i) => (
        <span key={i} className={i < n ? '' : 'is-empty'} aria-hidden="true">
          ❤
        </span>
      ))}
    </span>
  )
}

// `missing`: so many coins are needed before the thing can be put up. `flat`: nothing can be placed here.
export function WishBox({ profile, wish, topic, missing, flat, onSay, onGo }) {
  const t = useT()
  const [help, setHelp] = useState(t.lang === 'tr' && profile.level === 'beginner')
  const { name } = RESIDENTS[topic]
  const text = wish && wishText(wish, profile.level)
  return (
    <div className="wish">
      <p className="wish-who">
        <strong>{name}</strong> <Hearts profile={profile} topic={topic} />
      </p>
      {wish?.done && <p className="wish-thanks">💛 {t('Thank you for today!')}</p>}
      {wish && !wish.done && (
        <div className="wish-say">
          <p lang="en">
            <Glossed text={text.en} prefer={wish.ask === 'decor' ? decorKind(wish.what) : null} />{' '}
            <button type="button" className="speaker" aria-label={t('Listen')} onClick={() => onSay(text.en)}>
              🔊
            </button>
          </p>
          {help ? (
            <p className="muted" lang="tr">
              {text.tr}
            </p>
          ) : (
            <button type="button" className="link-btn" onClick={() => setHelp(true)}>
              {t('Show the Turkish')}
            </button>
          )}
          <div className="wish-go">
            <span>
              <Coins n={`+${wish.coins}`} /> ❤
            </span>
            {!(flat && wish.ask === 'decor') && (
              <button type="button" className="btn btn-primary btn-small" disabled={missing > 0} onClick={onGo}>
                {t(ACTIONS[wish.ask])}
              </button>
            )}
          </div>
          {flat && wish.ask === 'decor' ? (
            <p className="island-need">{t('This needs a device that shows the island in 3D.')}</p>
          ) : (
            missing > 0 && (
              <p className="island-need">
                {t('Still missing:')} <Coins n={missing} />
              </p>
            )
          )}
        </div>
      )}
    </div>
  )
}

export function WishRows({ profile, wishes, onOpen }) {
  const t = useT()
  if (!wishes.length) return null
  return (
    <>
      <h3>{t('Wishes of the residents')}</h3>
      <ul className="island-quests">
        {wishes.map((w) => (
          <li key={w.topic}>
            <span aria-hidden="true">{w.done ? '💛' : '💬'}</span>
            <div>
              <strong>
                {RESIDENTS[w.topic].name} <Hearts profile={profile} topic={w.topic} />
              </strong>
              <span className="muted" lang={w.done ? undefined : 'en'}>
                {w.done ? t('Thank you for today!') : wishText(w, profile.level).en}
              </span>
            </div>
            {!w.done && (
              <button type="button" className="btn btn-primary btn-small" onClick={() => onOpen(w.topic)} aria-label={t('Visit {name}', { name: RESIDENTS[w.topic].name })}>
                {t('Visit')}
              </button>
            )}
          </li>
        ))}
      </ul>
    </>
  )
}

export function GiftCard({ topic, ...props }) {
  const t = useT()
  const { name, gift } = RESIDENTS[topic]
  return <PresentCard {...props} kind={gift} title={`🎁 ${t('A present from {name}', { name })}`} text={t('You are best friends now! Only {name} gives this present.', { name })} />
}

// Something for the island that cannot be bought.
export function PresentCard({ kind, title, text, flat, onClose, onPut, onSay }) {
  const t = useT()
  const d = decorKind(kind)
  return (
    <Card title={title} onClose={onClose}>
      <p>{text}</p>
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
      {!flat && (
        <button type="button" className="btn btn-primary btn-block" onClick={onPut}>
          {t('Put it on the island')}
        </button>
      )}
      <p className="muted">{t('It also waits in the storage of the shop.')}</p>
    </Card>
  )
}
