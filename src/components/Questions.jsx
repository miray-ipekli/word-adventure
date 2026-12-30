import { useEffect, useMemo, useRef, useState } from 'react'
import { checkTyped, distractors, gapSentence, QUESTION_LABEL } from '../lib/srs.js'
import { caps, listen, matchWord, MIC_ERRORS, speak, stopSpeaking } from '../lib/speech.js'
import { play } from '../lib/sound.js'
import { useT } from '../lib/i18n.js'
import Glossed from './Glossed.jsx'
import WordPicture from './WordPicture.jsx'

export function SpeakerButton({ text, slow, big, label = 'Listen' }) {
  const t = useT()
  if (!caps.tts) return null
  return (
    <button
      type="button"
      className={`speaker ${big ? 'speaker-big' : ''}`}
      aria-label={slow ? t('{label} slowly', { label: t(label) }) : t(label)}
      onClick={() => speak(text, { slow })}
    >
      <span aria-hidden="true">{slow ? '🐢' : '🔊'}</span>
    </button>
  )
}

function shuffle(list) {
  return [...list].sort(() => Math.random() - 0.5)
}

// Shows the example sentence with the target word highlighted.
export function Example({ word }) {
  if (!word.ex) return null
  return (
    <p className="example">
      <Glossed text={word.ex} prefer={word} marked={[word.en]} />
    </p>
  )
}

// ☆ / ★ toggle. Starred words come back in practice even when they are already known.
export function StarButton({ word, on, onToggle }) {
  const t = useT()
  return (
    <button
      type="button"
      className={`star-btn ${on ? 'is-on' : ''}`}
      aria-pressed={on}
      aria-label={on ? t('Remove the star from {word}', { word: word.en }) : t('Star {word}', { word: word.en })}
      title={on ? t('Starred. Tap to remove the star.') : t('Star this word to practice it more')}
      onClick={() => {
        play('tap')
        onToggle(word.id)
      }}
    >
      {on ? '★' : '☆'}
    </button>
  )
}

export function Discover({ word, starred, onStar, onDone }) {
  const t = useT()
  useEffect(() => {
    play('discover')
    speak(word.en)
  }, [word])
  return (
    <div className="q-card discover">
      <span className="q-kicker">{t('New word discovered!')}</span>
      <WordPicture word={word} className="is-discover" />
      <div className="discover-word">
        <h2 className="word-xl">{word.en}</h2>
        <SpeakerButton text={word.en} />
        <SpeakerButton text={word.en} slow />
        <StarButton word={word} on={starred} onToggle={onStar} />
      </div>
      <p className="discover-tr">{word.tr}</p>
      {word.ex && (
        <div className="discover-ex">
          <Example word={word} />
          <SpeakerButton text={word.ex} label="Listen to the sentence" />
        </div>
      )}
      <div className="form-actions">
        <button type="button" className="btn btn-ghost" onClick={() => onDone(true)}>
          {t('I already know it')}
        </button>
        <button type="button" className="btn btn-primary" onClick={() => onDone(false)} autoFocus>
          {t('Got it!')}
        </button>
      </div>
    </div>
  )
}

export function Question({ word, type: asked, profile, locked, onResult, onSwitchType }) {
  const t = useT()
  // Own words may have no usable example sentence; then the gap question becomes a word choice.
  let type = asked
  if (type === 'gap' && !gapSentence(word)) type = 'reverse'
  if (type === 'order' && !word.ex) type = profile.level === 'beginner' ? 'build' : 'type'
  const label = t(QUESTION_LABEL[type])
  // the word, or the whole sentence without the gap
  useReadAfter(locked, { reverse: word.en, build: word.en, type: word.en, gap: word.ex }[type])
  return (
    <div className="q-card">
      <span className="q-kicker">{label}</span>
      {['meaning', 'reverse', 'listen', 'gap'].includes(type) && (
        <ChoiceQuestion word={word} type={type} profile={profile} locked={locked} onResult={onResult} />
      )}
      {type === 'build' && <BuildQuestion word={word} locked={locked} onResult={onResult} />}
      {type === 'order' && (
        <>
          <div className="q-prompt">
            <h2 className="word-xl word-tr">{word.tr}</h2>
            <p className="muted">{t('Use “{word}” in a sentence', { word: word.en })}</p>
          </div>
          <SentenceBuilder sentence={word.ex} locked={locked} onResult={onResult} />
        </>
      )}
      {type === 'type' && <TypeQuestion word={word} locked={locked} onResult={onResult} />}
      {type === 'speak' && <SpeakQuestion word={word} locked={locked} onResult={onResult} onSkip={() => onSwitchType('type')} />}
    </div>
  )
}

// Reads the right English after the answer, when it was not to be heard before.
function useReadAfter(answered, text) {
  useEffect(() => {
    if (!answered || !text) return
    const timer = setTimeout(() => speak(text), 600) // after the sound for right or wrong
    return () => {
      clearTimeout(timer)
      stopSpeaking()
    }
  }, [answered, text])
}

function ChoiceQuestion({ word, type, profile, locked, onResult }) {
  const t = useT()
  const field = type === 'meaning' ? 'tr' : 'en'
  const options = useMemo(
    () => shuffle([word, ...distractors(word, profile, field)]),
    // Options are fixed for this question; profile changes after answering must not reshuffle them.
    [word.id, type],
  )
  const [picked, setPicked] = useState(null)
  const gap = type === 'gap' ? gapSentence(word) : null

  useEffect(() => {
    if (type === 'listen') setTimeout(() => speak(word.en), 250)
  }, [type, word])

  const choose = (opt) => {
    if (picked || locked) return
    setPicked(opt.id)
    onResult(opt.id === word.id)
  }

  useEffect(() => {
    const onKey = (e) => {
      const n = Number(e.key)
      if (n >= 1 && n <= options.length && !e.target.closest?.('input')) choose(options[n - 1])
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <>
      <div className="q-prompt">
        {type === 'meaning' && (
          <div className="discover-word">
            <h2 className="word-xl">{word.en}</h2>
            <SpeakerButton text={word.en} />
          </div>
        )}
        {type === 'reverse' && <h2 className="word-xl word-tr">{word.tr}</h2>}
        {type === 'listen' && (
          <div className="listen-prompt">
            <SpeakerButton text={word.en} big />
            <SpeakerButton text={word.en} slow />
          </div>
        )}
        {type === 'gap' && (
          <>
            <p className="gap-sentence">
              <Glossed text={gap ?? word.ex} />
            </p>
            <p className="muted">{t('Hint: {tr}', { tr: word.tr })}</p>
          </>
        )}
      </div>
      <div className="options">
        {options.map((opt, i) => {
          const state = !picked ? '' : opt.id === word.id ? 'is-right' : opt.id === picked ? 'is-wrong' : 'is-dim'
          return (
            <button key={opt.id} type="button" className={`option ${state}`} onClick={() => choose(opt)} disabled={!!picked}>
              <span className="option-key">{i + 1}</span>
              {opt[field]}
            </button>
          )
        })}
      </div>
    </>
  )
}

function BuildQuestion({ word, locked, onResult }) {
  const t = useT()
  const target = word.en.toLowerCase()
  const letters = useMemo(
    () =>
      shuffle(
        [...target].map((ch, i) => ({ ch, i })).filter((x) => /[a-z']/.test(x.ch)),
      ),
    [target],
  )
  const slots = [...target].map((ch, i) => ({ ch, i, fixed: !/[a-z']/.test(ch) }))
  const fillable = slots.filter((s) => !s.fixed)
  const [placed, setPlaced] = useState([])
  const [done, setDone] = useState(false)

  const add = (tile) => {
    if (done || locked) return
    play('tap')
    const next = [...placed, tile]
    setPlaced(next)
    if (next.length === fillable.length) {
      const answer = next.map((t) => t.ch).join('')
      const expected = fillable.map((s) => s.ch).join('')
      setDone(true)
      onResult(answer === expected)
    }
  }
  const remove = (k) => !done && setPlaced(placed.filter((_, i) => i !== k))

  let cursor = 0
  return (
    <>
      <div className="q-prompt">
        <h2 className="word-xl word-tr">{word.tr}</h2>
        <SpeakerButton text={word.en} />
      </div>
      <div className="build-slots" aria-label={t('Your answer')}>
        {slots.map((s) => {
          if (s.fixed) return <span key={s.i} className="build-gap" />
          const k = cursor++
          const tile = placed[k]
          return (
            <button key={s.i} type="button" className={`build-slot ${tile ? 'is-filled' : ''}`} onClick={() => tile && remove(k)}>
              {tile?.ch ?? ''}
            </button>
          )
        })}
      </div>
      <div className="build-tiles">
        {letters.map((t) => {
          const used = placed.some((p) => p.i === t.i)
          return (
            <button key={t.i} type="button" className="tile" disabled={used || done} onClick={() => add(t)}>
              {t.ch}
            </button>
          )
        })}
      </div>
    </>
  )
}

const tokenKey = (t) => t.toLowerCase().replace(/[^a-z0-9'’-]/g, '')

// Word tiles to put in order. Used for phrases, the Story Tower and the role-play fallback.
export function SentenceBuilder({ sentence, locked, onResult }) {
  const t = useT()
  const tokens = useMemo(() => sentence.split(/\s+/).map((t, i) => ({ t, i, key: tokenKey(t) })), [sentence])
  const tiles = useMemo(() => {
    let mixed = shuffle(tokens)
    for (let n = 0; n < 5 && tokens.length > 1 && mixed.every((x, i) => x.key === tokens[i].key); n++) mixed = shuffle(tokens)
    return mixed
  }, [tokens])
  const [placed, setPlaced] = useState([])
  const [done, setDone] = useState(false)
  useReadAfter(done, sentence)

  const add = (tile) => {
    if (done || locked) return
    play('tap')
    const next = [...placed, tile]
    setPlaced(next)
    if (next.length === tokens.length) {
      setDone(true)
      onResult(next.every((x, i) => x.key === tokens[i].key))
    }
  }

  return (
    <>
      <div className="order-answer" aria-label={t('Your sentence')}>
        {placed.length ? (
          placed.map((tile, k) => (
            <button key={tile.i} type="button" className="tile tile-word is-placed" onClick={() => !done && setPlaced(placed.filter((_, j) => j !== k))}>
              {tile.t}
            </button>
          ))
        ) : (
          <span className="muted">{t('Tap the words in the right order')}</span>
        )}
      </div>
      <div className="build-tiles">
        {tiles.map((tile) => (
          <button
            key={tile.i}
            type="button"
            className="tile tile-word"
            disabled={done || placed.some((p) => p.i === tile.i)}
            onClick={() => add(tile)}
          >
            <Glossed text={tile.t} tap={false} />
          </button>
        ))}
      </div>
    </>
  )
}

function TypeQuestion({ word, locked, onResult }) {
  const t = useT()
  const [value, setValue] = useState('')
  const [hint, setHint] = useState(false)
  const [done, setDone] = useState(false)
  const input = useRef(null)
  useEffect(() => input.current?.focus(), [])

  const submit = (e) => {
    e.preventDefault()
    if (done || locked || !value.trim()) return
    const r = checkTyped(value, word.en)
    setDone(true)
    onResult(r.correct, r.correct && !r.exact ? t('Almost perfect! It\'s spelled "{word}".', { word: word.en }) : null)
  }

  return (
    <form onSubmit={submit} className="type-form">
      <div className="q-prompt">
        <h2 className="word-xl word-tr">{word.tr}</h2>
        {hint && <p className="muted">{t('Starts with “{start}…” · {n} letters', { start: word.en.slice(0, 2), n: word.en.length })}</p>}
      </div>
      <input
        ref={input}
        id="type-answer"
        className="input input-xl"
        autoComplete="off"
        autoCapitalize="off"
        spellCheck="false"
        placeholder={t('Type the English word')}
        value={value}
        disabled={done}
        onChange={(e) => setValue(e.target.value)}
      />
      <div className="form-actions">
        <button type="button" className="btn btn-ghost" disabled={hint || done} onClick={() => setHint(true)}>
          {t('Show a hint')}
        </button>
        <button type="submit" className="btn btn-primary" disabled={!value.trim() || done}>
          {t('Check')}
        </button>
      </div>
    </form>
  )
}

function SpeakQuestion({ word, locked, onResult, onSkip }) {
  const t = useT()
  const [state, setState] = useState('idle') // idle | listening | retry | done
  const [heard, setHeard] = useState('')
  const [error, setError] = useState('')
  const tries = useRef(0)

  const record = async () => {
    if (locked || state === 'listening' || state === 'done') return
    setError('')
    try {
      const alts = await listen({ onStart: () => setState('listening') })
      const r = matchWord(alts, word.en)
      setHeard(r.heard)
      tries.current += 1
      if (r.correct) {
        setState('done')
        onResult(true, null, 'speak')
      } else if (tries.current < 2) {
        setState('retry')
        play('wrong')
      } else {
        setState('done')
        onResult(false, r.heard ? t('I heard “{heard}”.', { heard: r.heard }) : null)
      }
    } catch (e) {
      setState('idle')
      setError(t(MIC_ERRORS[e.message] ?? 'Something went wrong with the microphone.'))
    }
  }

  return (
    <>
      <div className="q-prompt">
        <div className="discover-word">
          <h2 className="word-xl">{word.en}</h2>
          <SpeakerButton text={word.en} />
          <SpeakerButton text={word.en} slow />
        </div>
        <p className="muted">{word.tr}</p>
      </div>
      <button
        type="button"
        className={`mic ${state === 'listening' ? 'is-listening' : ''}`}
        onClick={record}
        disabled={state === 'done'}
        aria-label={t('Tap and say the word')}
      >
        <span aria-hidden="true">🎙️</span>
      </button>
      <p className="mic-status" aria-live="polite">
        {state === 'listening' && t('Listening… say the word now')}
        {state === 'idle' && !error && t('Tap the microphone and say the word')}
        {state === 'retry' && t('I heard “{heard}”. One more try!', { heard: heard || '…' })}
      </p>
      {error && <p className="error-note">{error}</p>}
      {state !== 'done' && (
        <button type="button" className="btn btn-ghost btn-small" onClick={onSkip}>
          {t("I can't speak right now, let me type")}
        </button>
      )}
    </>
  )
}
