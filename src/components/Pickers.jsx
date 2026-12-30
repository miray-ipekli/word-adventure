import { LEVELS, TOPICS, PICK_COUNT } from '../data/topics.js'
import { AVATAR_COLORS, avatarBackground, STRIPES } from '../lib/storage.js'
import { play } from '../lib/sound.js'
import { LANGS, useT } from '../lib/i18n.js'
import HeroPicture from './HeroPicture.jsx'
import Wardrobe from './Wardrobe.jsx'
import { lookOf } from '../lib/look.js'

// The face of an explorer. `who` is a profile or the public card of one: { id, avatar, color }.
export function Avatar({ who, size = 56 }) {
  return (
    <span className="avatar" style={{ '--avatar-bg': avatarBackground(who.color), width: size, height: size, fontSize: size * 0.55 }}>
      <HeroPicture look={lookOf(who)} stored />
    </span>
  )
}

// The explorer's character with everything it can wear; `onChange` gets { avatar, color }.
export function AvatarPicker({ avatar, color, onChange, profile }) {
  const t = useT()
  return (
    <div className="avatar-picker">
      <Wardrobe big stage={avatarBackground(color)} profile={profile} look={avatar} onChange={(next) => onChange({ avatar: next, color })} />
      <span className="field-label">{t('Background of the picture')}</span>
      <div className="color-row" role="radiogroup" aria-label={t('Color')}>
        {AVATAR_COLORS.map((c) => (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={c === color}
            aria-label={c === STRIPES ? t('Yellow and navy stripes') : t('Color {c}', { c })}
            title={c === STRIPES ? t('Yellow and navy stripes') : undefined}
            className={`color-dot ${c === color ? 'is-on' : ''}`}
            style={{ background: avatarBackground(c) }}
            onClick={() => onChange({ avatar, color: c })}
          />
        ))}
      </div>
    </div>
  )
}

export function LevelPicker({ value, onChange }) {
  const t = useT()
  return (
    <div className="level-grid" role="radiogroup" aria-label={t('Level')}>
      {LEVELS.map((l, i) => (
        <button
          key={l.id}
          type="button"
          role="radio"
          aria-checked={value === l.id}
          className={`level-card ${value === l.id ? 'is-on' : ''}`}
          onClick={() => {
            play('tap')
            onChange(l.id)
          }}
        >
          <span className="level-stars" aria-hidden="true">
            {'★'.repeat(i + 1)}
            <span className="dim">{'★'.repeat(LEVELS.length - i - 1)}</span>
          </span>
          <span className="level-name">{t(l.name)}</span>
          <span className="level-blurb">{t(l.blurb)}</span>
          <span className="level-hint">{l.hint}</span>
        </button>
      ))}
    </div>
  )
}

export function TopicPicker({ value, onChange }) {
  const t = useT()
  const toggle = (id) => {
    if (value.includes(id)) onChange(value.filter((x) => x !== id))
    else if (value.length < PICK_COUNT) {
      play('tap')
      onChange([...value, id])
    }
  }
  return (
    <>
      <p className="pick-counter" aria-live="polite">
        <strong>{value.length}</strong> / {t('{n} topics chosen', { n: PICK_COUNT })}
        {value.length === PICK_COUNT && <span className="pick-done"> · {t('Ready to build!')}</span>}
      </p>
      <div className="topic-grid">
        {TOPICS.map((topic) => {
          const order = value.indexOf(topic.id)
          const on = order >= 0
          const full = !on && value.length >= PICK_COUNT
          return (
            <button
              key={topic.id}
              type="button"
              aria-pressed={on}
              disabled={full}
              className={`topic-card ${on ? 'is-on' : ''}`}
              style={{ '--topic': topic.color }}
              onClick={() => toggle(topic.id)}
            >
              <span className="topic-icon" aria-hidden="true">
                {topic.icon}
              </span>
              <span className="topic-name">{t(topic.name)}</span>
              {on && <span className="topic-order">{order + 1}</span>}
            </button>
          )
        })}
      </div>
    </>
  )
}

// Interface language: English or Turkish. Words being learned always stay English.
export function LangPicker({ value, onChange }) {
  const t = useT()
  return (
    <div className="filter-row" role="radiogroup" aria-label={t('Menu language')}>
      {LANGS.map((l) => (
        <button
          key={l.id}
          type="button"
          role="radio"
          aria-checked={value === l.id}
          className={`filter ${value === l.id ? 'is-on' : ''}`}
          onClick={() => {
            play('tap')
            onChange(l.id)
          }}
        >
          {l.name}
        </button>
      ))}
    </div>
  )
}

// Small switch for the corner of the start screen and the top bar of the map. It names the
// language it switches to; where there is little room only the short code is shown (see
// .lang-code in styles.css).
export function LangSwitch({ value, onChange }) {
  const t = useT()
  const other = LANGS.find((l) => l.id !== value) ?? LANGS[0]
  return (
    <button
      type="button"
      className="btn btn-small lang-switch"
      onClick={() => {
        play('tap')
        onChange(other.id)
      }}
      aria-label={t('Menu language')}
      title={t('Menu language')}
    >
      <span className="lang-globe" aria-hidden="true">
        🌐
      </span>{' '}
      <span className="lang-name">{other.name}</span>
      <span className="lang-code" aria-hidden="true">
        {other.id.toUpperCase()}
      </span>
    </button>
  )
}
