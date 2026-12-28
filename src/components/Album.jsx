import { useMemo, useState } from 'react'
import { topicById } from '../data/topics.js'
import { albumCount, albumPages, tierOf, toNextTier } from '../lib/album.js'
import { isStarred, levelName } from '../lib/srs.js'
import { play } from '../lib/sound.js'
import { caps, speak } from '../lib/speech.js'
import { useT } from '../lib/i18n.js'
import { Example, SpeakerButton, StarButton } from './Questions.jsx'
import Modal from './Modal.jsx'
import WordPicture from './WordPicture.jsx'

const TIER_LABEL = { bronze: 'Bronze card', silver: 'Silver card', gold: 'Gold card' }

export default function Album({ profile, actions, onExit }) {
  const t = useT()
  const pages = useMemo(() => albumPages(profile), [profile])
  const [key, setKey] = useState(() => (pages.find((p) => p.found) ?? pages[0])?.key)
  const [open, setOpen] = useState(null)
  const page = pages.find((p) => p.key === key) ?? pages[0]
  const all = albumCount(pages)
  const topic = topicById(page.topic)

  const show = (word) => {
    play('tap')
    setOpen(word)
    if (caps.tts) speak(word.en)
  }

  return (
    <div className="screen page-screen album-screen">
      <header className="page-top">
        <button type="button" className="icon-btn" onClick={onExit} aria-label={t('Back to the island')}>
          ←
        </button>
        <h1 className="title-lg">{t('Card album')}</h1>
        <span className="album-total tabular">
          {all.found} / {all.total}
        </span>
      </header>

      <nav className="album-tabs" aria-label={t('Album pages')}>
        {pages.map((p) => {
          const tp = topicById(p.topic)
          return (
            <button
              key={p.key}
              type="button"
              className={`filter ${p.key === page.key ? 'is-on' : ''}`}
              style={{ '--topic': tp.color }}
              aria-pressed={p.key === page.key}
              onClick={() => {
                play('tap')
                setKey(p.key)
              }}
            >
              <span aria-hidden="true">{tp.icon}</span> {t(tp.name)}
              {p.level !== profile.level && ` · ${t(levelName(p.level))}`}{' '}
              <span className="tabular">
                {p.found}/{p.words.length}
              </span>
            </button>
          )
        })}
      </nav>

      <main className="album-page panel sticker" style={{ '--topic': topic.color }}>
        <p className="muted album-hint">{t('Discover a word to get its card. Remember it on more days and it turns silver, then gold.')}</p>
        <ul className="album-grid">
          {page.words.map(({ word, tier }) => (
            <li key={word.id}>
              {tier ? (
                <button type="button" className={`word-card tier-${tier}`} onClick={() => show(word)}>
                  <WordPicture word={word} />
                  <strong>{word.en}</strong>
                  <small>{word.tr}</small>
                </button>
              ) : (
                <div className="word-card is-locked" role="img" aria-label={t('Card not found yet')}>
                  <WordPicture word={word} />
                  <strong>???</strong>
                </div>
              )}
            </li>
          ))}
        </ul>
      </main>

      {open && <CardDialog word={open} profile={profile} actions={actions} onClose={() => setOpen(null)} />}
    </div>
  )
}

function CardDialog({ word, profile, actions, onClose }) {
  const t = useT()
  const card = profile.cards[word.id]
  const tier = tierOf(card)
  const need = toNextTier(card)
  return (
    <Modal label={word.en} onClose={onClose}>
      <div className="card-dialog">
        <div className={`word-card is-big tier-${tier}`}>
          <WordPicture word={word} />
          <strong>{word.en}</strong>
          <small>{word.tr}</small>
        </div>
        <div className="discover-word">
          <SpeakerButton text={word.en} />
          <SpeakerButton text={word.en} slow />
          <StarButton word={word} on={isStarred(profile, word.id)} onToggle={actions.star} />
        </div>
        <Example word={word} />
        <p className="muted">
          <strong>{t(TIER_LABEL[tier])}</strong>
          {need > 0 &&
            ` · ${
              tier === 'bronze'
                ? t.plural(need, '{n} more right answer for silver', '{n} more right answers for silver')
                : t.plural(need, '{n} more right answer for gold', '{n} more right answers for gold')
            }`}
        </p>
        <button type="button" className="btn btn-primary" onClick={onClose}>
          {t('Close')}
        </button>
      </div>
    </Modal>
  )
}
