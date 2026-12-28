import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { islandContent, topicById } from '../data/topics.js'
import { caps, listen, matchSentence, MIC_ERRORS, speakThen } from '../lib/speech.js'
import { play } from '../lib/sound.js'
import { useT } from '../lib/i18n.js'
import Glossed from './Glossed.jsx'
import { SentenceBuilder, SpeakerButton } from './Questions.jsx'

const PASS = 70
const MAX_TRIES = 3

// The Castle scene: the other character speaks, you answer each line out loud.
// Without a microphone, your lines are built from word tiles instead.
// `world`: on the 3D island the resident of the building plays the other character, and the words appear
// above the resident (world.slot) instead of in a chat.
export default function RolePlay({ profile, topicId, actions, onDone, onExit, world }) {
  const t = useT()
  const { roleplay } = islandContent(topicId, profile.level)
  // Switches the rest of the scene to word tiles when speaking is not possible right now.
  const [tiles, setTiles] = useState(false)
  const voice = caps.mic && profile.micOn !== false && !tiles
  const [at, setAt] = useState(0)
  const [state, setState] = useState('idle') // idle | listening | result
  const [result, setResult] = useState(null)
  const [tries, setTries] = useState(0)
  const [error, setError] = useState('')
  const [built, setBuilt] = useState(null)
  const [log, setLog] = useState([])

  const line = roleplay.lines[at]
  const finished = at >= roleplay.lines.length
  const yourTurn = line?.[0] === 'you'
  const heard = line && !yourTurn ? line : log.findLast((l) => l[0] === 'npc')

  useEffect(() => {
    if (!world) return
    world.scene.current.talking = !!line && !yourTurn
    return () => {
      world.scene.current.talking = false
    }
  }, [at])

  // The other character's lines are read aloud, then the scene moves on.
  useEffect(() => {
    if (!line || yourTurn) return
    let cancelled = false
    speakThen(line[1], () =>
      setTimeout(() => {
        if (cancelled) return
        setLog((l) => [...l, line])
        setAt((a) => a + 1)
      }, 400),
    )
    return () => {
      cancelled = true
    }
  }, [at])

  useEffect(() => {
    if (!finished) return
    actions.xp(15 * roleplay.lines.filter((l) => l[0] === 'you').length)
    play('fanfare')
    world?.react('cheer')
    onDone()
    // Runs once, when the scene ends.
  }, [finished])

  const moveOn = () => {
    setLog((l) => [...l, line])
    setResult(null)
    setTries(0)
    setBuilt(null)
    setState('idle')
    setError('')
    setAt((a) => a + 1)
  }

  const record = async () => {
    setError('')
    try {
      const alts = await listen({ onStart: () => setState('listening') })
      const r = matchSentence(alts, line[1])
      setResult(r)
      setTries((n) => n + 1)
      setState('result')
      play(r.score >= PASS ? 'correct' : 'wrong')
      world?.react(r.score >= PASS ? 'happy' : 'oops')
    } catch (e) {
      setState('idle')
      setError(t(MIC_ERRORS[e.message] ?? 'Something went wrong with the microphone.'))
      // Blocked, missing or unsupported microphone: finish the scene with word tiles instead.
      if (e.message !== 'no-speech') setTiles(true)
    }
  }

  return (
    <div className="screen session-screen">
      <header className="session-top">
        <button type="button" className="icon-btn" onClick={onExit} aria-label={t('Back to the island')}>
          ✕
        </button>
        <h1 className="session-title">🏰 {roleplay.title}</h1>
      </header>

      <main className="session-stage">
        {/* On the island the scene speaks for itself after the first answer. */}
        {!(world && log.some((l) => l[0] === 'you')) && (
          <p className="scene-note">
            <Glossed text={roleplay.scene} />
          </p>
        )}

        {world?.slot &&
          heard &&
          !finished &&
          createPortal(
            <p className="island-talk" key={heard[1]} role="status">
              <Glossed text={heard[1]} />
            </p>,
            world.slot,
          )}
        {!world && <div className="chat">
          {log.map((l, i) => (
            <p key={i} className={`bubble bubble-${l[0]}`}>
              <Glossed text={l[1]} />
            </p>
          ))}
          {line && !yourTurn && <p className="bubble bubble-npc is-speaking"><Glossed text={line[1]} /></p>}
        </div>}

        {line && yourTurn && (
          <div className="panel sticker q-panel">
            <div className="q-card">
              <span className="q-kicker">{voice ? t('Your turn: say this line') : t('Your turn: build your line')}</span>
              {voice ? (
                <>
                  <p className="studio-sentence">
                    <Glossed text={line[1]} hits={result?.hits} />
                  </p>
                  <p className="muted">{line[2]}</p>
                  <div className="listen-prompt">
                    <SpeakerButton text={line[1]} label="Listen first" />
                    <SpeakerButton text={line[1]} slow label="Listen first" />
                  </div>
                  <button
                    type="button"
                    className={`mic ${state === 'listening' ? 'is-listening' : ''}`}
                    onClick={record}
                    disabled={state === 'listening'}
                    aria-label={t('Tap and say your line')}
                  >
                    <span aria-hidden="true">🎙️</span>
                  </button>
                  <p className="mic-status" aria-live="polite">
                    {state === 'listening' && t('Listening… say your line')}
                    {state === 'idle' && !error && t('Tap the microphone and say your line')}
                    {state === 'result' &&
                      result &&
                      (result.score >= PASS
                        ? t('{n}% · well said!', { n: result.score })
                        : t('{n}% · the red words need another try', { n: result.score }))}
                  </p>
                  {error && <p className="error-note">{error}</p>}
                  <div className="form-actions">
                    {state === 'result' && result.score < PASS && tries >= MAX_TRIES ? (
                      <button type="button" className="btn btn-ghost" onClick={moveOn}>
                        {t('Continue anyway')}
                      </button>
                    ) : state === 'result' && result.score >= PASS ? (
                      <span />
                    ) : (
                      <button type="button" className="btn btn-ghost btn-small" onClick={() => setTiles(true)} disabled={state === 'listening'}>
                        {t("I can't speak right now, let me build it")}
                      </button>
                    )}
                    {state === 'result' && result.score >= PASS && (
                      <button type="button" className="btn btn-primary" onClick={moveOn} autoFocus>
                        {t('Continue')}
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <>
                  {error && (
                    <p className="error-note">
                      {error} {t('Build your line with the word tiles instead.')}
                    </p>
                  )}
                  <p className="muted">{line[2]}</p>
                  <SentenceBuilder key={at} sentence={line[1]} locked={built !== null} onResult={(ok) => (play(ok ? 'correct' : 'wrong'), world?.react(ok ? 'happy' : 'oops'), setBuilt(ok))} />
                  {built !== null && (
                    <>
                      <p className={built ? 'success-note' : 'error-note'}>
                        {built ? t('Well said!') : t('Almost. Your line is:')} <strong><Glossed text={line[1]} /></strong> <SpeakerButton text={line[1]} />
                      </p>
                      <button type="button" className="btn btn-primary" onClick={moveOn} autoFocus>
                        {t('Continue')}
                      </button>
                    </>
                  )}
                </>
              )}
            </div>
          </div>
        )}

        {finished && (
          <div className="panel sticker end-card">
            <div className="big-icon" aria-hidden="true">
              🎭
            </div>
            <h2 className="title-lg">{t('Scene complete!')}</h2>
            <p className="muted">
              {t('{name}: the exam at the castle is open now. You need {pct}% to plant your flag.', {
                name: t(topicById(topicId).name),
                pct: profile.level === 'beginner' ? 70 : 85,
              })}
            </p>
            <button type="button" className="btn btn-primary" onClick={onExit} autoFocus>
              {t('Back to the island')}
            </button>
          </div>
        )}
      </main>
    </div>
  )
}
