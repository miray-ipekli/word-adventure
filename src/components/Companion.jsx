import { useCallback, useEffect, useRef, useState } from 'react'
import Parrot from './Parrot.jsx'
import { MASCOT_NAME } from '../lib/mascot.js'
import { useT } from '../lib/i18n.js'

// How long a mood plays before Pip goes back to idle, and how long a speech bubble stays.
const MOOD_MS = { happy: 900, cheer: 1600, oops: 1300, grow: 1800 }
const SAY_MS = 2800

// Pip's state: a mood that settles back to idle, and an optional line in a speech bubble.
// `react(mood, say)` restarts the animation even when the mood is the same as before.
export function usePip(initialSay = null) {
  const [pip, setPip] = useState({ mood: 'idle', say: initialSay, n: 0 })
  const timers = useRef([])
  const react = useCallback((mood, say = null) => setPip((p) => ({ mood, say, n: p.n + 1 })), [])
  useEffect(() => {
    timers.current.forEach(clearTimeout)
    timers.current = []
    if (pip.mood !== 'idle') timers.current.push(setTimeout(() => setPip((p) => ({ ...p, mood: 'idle' })), MOOD_MS[pip.mood] ?? 1000))
    if (pip.say) timers.current.push(setTimeout(() => setPip((p) => ({ ...p, say: null })), SAY_MS))
    return () => timers.current.forEach(clearTimeout)
  }, [pip.n])
  return [pip, react]
}

export function stageLabel(t, stage) {
  return { chick: t('Chick'), young: t('Young parrot'), captain: t('Captain') }[stage]
}

// Pip with a speech bubble on the left. `quiet` leaves the bubble out, for a parent that shows
// pip.say itself.
export default function Companion({ stage, pip, quiet = false, className = '', onTap }) {
  const t = useT()
  const bird = <Parrot key={pip.n} stage={stage} mood={pip.mood} label={t('{name} the parrot', { name: MASCOT_NAME })} />
  return (
    <div className={`companion ${className}`}>
      {pip.say && !quiet && (
        <p className="pip-bubble" key={`say-${pip.n}`} role="status">
          {pip.say}
        </p>
      )}
      {onTap ? (
        <button type="button" className="pip-tap" onClick={onTap}>
          {bird}
        </button>
      ) : (
        bird
      )}
    </div>
  )
}

// How far Pip is from growing again, shown on the end card and the map.
export function PipProgress({ stage, compact = false }) {
  const t = useT()
  return (
    <div className={`pip-progress ${compact ? 'is-compact' : ''}`}>
      {!compact && <Parrot stage={stage.id} mood="idle" className="pip-mini" />}
      <div className="pip-progress-text">
        <strong>
          {MASCOT_NAME} · {stageLabel(t, stage.id)}
        </strong>
        <div className="meter" aria-hidden="true">
          <span style={{ width: `${Math.round(stage.progress * 100)}%` }} />
        </div>
        <span className="muted">
          {stage.next
            ? t.plural(stage.toNext, '{name} needs {n} more strong word to grow.', '{name} needs {n} more strong words to grow.', { name: MASCOT_NAME })
            : t('{name} is a captain. Keep your words strong!', { name: MASCOT_NAME })}
          {compact && <> {t('A word is strong when you know it on three different days.')}</>}
        </span>
      </div>
    </div>
  )
}
