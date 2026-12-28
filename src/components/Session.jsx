import { useEffect, useMemo, useRef, useState } from 'react'
import { topicById } from '../data/topics.js'
import { isStarred, stagesOf, wordIndex } from '../lib/srs.js'
import { passMark } from '../lib/islands.js'
import { play } from '../lib/sound.js'
import { Discover, Example, Question, SpeakerButton, StarButton } from './Questions.jsx'
import Confetti from './Confetti.jsx'
import Companion, { PipProgress, usePip } from './Companion.jsx'
import Parrot from './Parrot.jsx'
import { comboMilestone, MASCOT_NAME, mascotStage, strongCount } from '../lib/mascot.js'
import { centerOf, flyCoins } from '../lib/juice.js'
import { tierOf } from '../lib/album.js'
import WordPicture from './WordPicture.jsx'
import StagePath from './StagePath.jsx'
import { playMusic, playStinger } from '../lib/music.js'
import { useT } from '../lib/i18n.js'

const PRAISE = ['Great!', 'Nice one!', 'Excellent!', 'You got it!', 'Brilliant!', 'Perfect!']
const MAX_RETRIES = 1

// After a miss, the word comes back a few steps later with an easier question.
const EASIER = { speak: 'gap', type: 'gap', build: 'gap', order: 'gap', gap: 'reverse', listen: 'meaning', reverse: 'meaning', meaning: 'meaning' }

// mode 'exam' is the Castle's final exam: no second chances, a pass mark, and correct answers
// do not move words forward (only misses are recorded, so they come back as tricky words).
// `world`: the session is played on the 3D island. Its Pip and resident react through world.react(mood, say),
// so the drawn Pip stays away and the island shows behind the question.
export default function Session({ profile, steps: initialSteps, mode, topicId, actions, onExamDone, onExit, world }) {
  const index = useMemo(() => wordIndex(profile), [profile])
  const [steps, setSteps] = useState(initialSteps)
  const [at, setAt] = useState(0)
  const [feedback, setFeedback] = useState(null)
  const [combo, setCombo] = useState(0)
  const [tally, setTally] = useState({ xp: 0, right: 0, wrong: 0, words: {} })
  const [retries, setRetries] = useState({})
  const t = useT()
  // Pip's stage when the session started, to celebrate if Pip grows during it.
  const [startStage] = useState(() => mascotStage(strongCount(profile)).index)
  // The stars of the island's stages when the session started, to show the ones won during it.
  const [startStars] = useState(() => (mode === 'island' ? stagesOf(profile, topicId).map((s) => s.stars) : []))
  const [pip, drawnReact] = usePip(t("Ahoy! Let's collect some words."))
  const pipReact = world?.react ?? drawnReact
  const [burst, setBurst] = useState(null)
  const xpRef = useRef(null)
  const panelRef = useRef(null)
  const tapAt = useRef(null)

  const step = steps[at]
  const word = step ? index.get(step.wordId) : null
  const finished = at >= steps.length
  const exam = mode === 'exam'
  const stage = mascotStage(strongCount(profile))
  const title = t({ island: topicById(topicId)?.name, exam: 'Castle exam', tricky: 'Tricky words', starred: 'Starred words' }[mode] ?? 'Daily review')
  const score = tally.right + tally.wrong ? tally.right / (tally.right + tally.wrong) : 0
  const passed = exam && score >= passMark(profile.level)

  useEffect(() => {
    world?.react('hello', t("Ahoy! Let's collect some words."))
  }, [])

  useEffect(() => {
    if (!finished || !steps.length) return
    world?.react(exam && !passed ? 'oops' : 'cheer')
    if (exam && !passed) {
      play('wrong')
      playMusic(null)
    } else {
      // With music on, a recorded stinger takes the place of the synthesized fanfare.
      const grew = stage.index > startStage
      if (!playStinger(grew ? 'grow' : 'win')) play(grew ? 'grow' : 'fanfare')
    }
    if (exam) onExamDone(passed)
    // Runs once, when the last step is answered.
  }, [finished])

  const next = () => {
    setFeedback(null)
    setAt((a) => a + 1)
  }

  const gain = (xp) => {
    actions.xp(xp)
    setTally((t) => ({ ...t, xp: t.xp + xp }))
  }

  const onDiscover = (known) => {
    actions.discover(word.id, known)
    gain(5)
    flyCoins(tapAt.current ?? centerOf(panelRef.current), xpRef.current, 3)
    pipReact('happy')
    if (known) {
      // Remove the follow-up "meaning" quiz: a known word is checked tomorrow instead.
      setSteps((s) => s.filter((x, i) => i <= at || x.wordId !== word.id))
    }
    next()
  }

  const onResult = (correct, note, kind) => {
    if ((!step.practice && !step.exam) || !correct) actions.answer(word.id, correct)
    const newCombo = correct ? combo + 1 : 0
    setCombo(newCombo)
    setTally((t) => ({
      ...t,
      right: t.right + (correct ? 1 : 0),
      wrong: t.wrong + (correct ? 0 : 1),
      words: { ...t.words, [word.id]: t.words[word.id] === false ? false : correct },
    }))
    if (correct) {
      play('correct')
      gain((kind === 'speak' ? 15 : 10) + (newCombo >= 3 ? 5 : 0))
      flyCoins(tapAt.current ?? centerOf(panelRef.current), xpRef.current, newCombo >= 3 ? 7 : 5)
      const tier = comboMilestone(newCombo)
      if (tier) {
        setBurst({ tier, combo: newCombo, n: (burst?.n ?? 0) + 1 })
        setTimeout(() => play(`combo${tier}`), 180)
        setTimeout(() => play('chirp'), 520)
        pipReact('cheer')
      } else {
        pipReact('happy')
      }
    } else {
      play('wrong')
      const lines = encourage(t)
      pipReact('oops', lines[Math.floor(Math.random() * lines.length)])
      const used = retries[word.id] ?? 0
      if (!exam && used < MAX_RETRIES) {
        setRetries((r) => ({ ...r, [word.id]: used + 1 }))
        setSteps((s) => {
          const copy = [...s]
          copy.splice(Math.min(copy.length, at + 3), 0, { kind: 'quiz', wordId: word.id, type: EASIER[step.type], retry: true })
          return copy
        })
      }
    }
    setFeedback({
      correct,
      note,
      title: t(correct ? PRAISE[Math.floor(Math.random() * PRAISE.length)] : 'Not quite'),
    })
  }

  const switchType = (type) => setSteps((s) => s.map((x, i) => (i === at ? { ...x, type } : x)))

  if (!steps.length) {
    return (
      <div className="screen sea-screen">
        <div className="panel sticker end-card">
          <div className="big-icon" aria-hidden="true">
            🏝️
          </div>
          <h2 className="title-lg">{t('Nothing to do here right now')}</h2>
          <p className="muted">{t('Your words are resting. Come back when reviews are due, or practice speaking in the meantime.')}</p>
          <button type="button" className="btn btn-primary" onClick={onExit}>
            {t('Back to the map')}
          </button>
        </div>
      </div>
    )
  }

  if (finished) {
    const total = tally.right + tally.wrong
    const accuracy = total ? Math.round((tally.right / total) * 100) : 100
    const grew = stage.index > startStage
    const stages = startStars.length ? stagesOf(profile, topicId) : []
    const won = stages.reduce((n, s, i) => n + Math.max(0, s.stars - startStars[i]), 0)
    const current = stages.findIndex((s) => !s.stars)
    const left = current < 0 ? 0 : stages[current].words.length - stages[current].done
    const opened = current < 0 && startStars.some((n) => !n)
    const missed = Object.entries(tally.words)
      .filter(([, ok]) => ok === false)
      .map(([id]) => index.get(id))
    return (
      <div className="screen sea-screen">
        {(!exam || passed) && <Confetti />}
        <div className="panel sticker end-card">
          {grew ? (
            <div className="pip-grew">
              <Parrot stage={stage.id} mood="grow" className="pip-hero" label={t('{name} the parrot', { name: MASCOT_NAME })} />
              <p className="pip-grew-title">{grownLine(t, stage.id)}</p>
            </div>
          ) : (
            <div className="big-icon" aria-hidden="true">
              {exam ? (passed ? '🏰' : '🛡️') : '🏆'}
            </div>
          )}
          <h2 className="title-lg">
            {!exam
              ? t('Adventure complete!')
              : passed
                ? t('{name} is conquered!', { name: t(topicById(topicId)?.name ?? '') })
                : t('The castle held this time')}
          </h2>
          {exam && (
            <p className={passed ? 'success-note' : 'muted'}>
              {passed
                ? world
                  ? t('Your flag flies on the island now. You can always come back here.')
                  : t('Your flag is on the island and the next island is open. You can always come back here.')
                : t(
                    'You need {pct}% to win. The words you missed are now tricky words. Practice them and try the castle again tomorrow.',
                    { pct: Math.round(passMark(profile.level) * 100) },
                  )}
            </p>
          )}
          <div className="stat-row">
            <div className="stat stat-xp">
              <strong className="tabular">+{tally.xp}</strong>
              <span>XP</span>
            </div>
            <div className="stat stat-mastered">
              <strong className="tabular">{accuracy}%</strong>
              <span>{t('Accuracy')}</span>
            </div>
            <div className="stat stat-learning">
              <strong className="tabular">{Object.keys(tally.words).length}</strong>
              <span>{t('Words')}</span>
            </div>
          </div>
          {stages.length > 0 && (
            <div className="stage-result">
              {won > 0 && <p className="stage-won">{t.plural(won, 'You won a star!', 'You won {n} stars!')}</p>}
              <StagePath stages={stages} current={current} before={startStars} />
              {opened && <p className="success-note">{t('Every stage has a star. You can sail to the next island!')}</p>}
              {current >= 0 && (
                <p className="muted">
                  {t.plural(left, 'Stage {n}: answer 1 more word right to earn its star.', 'Stage {n}: answer {left} more words right to earn its star.', { n: current + 1, left })}
                </p>
              )}
            </div>
          )}
          <PipProgress stage={stage} />
          {missed.length > 0 && (
            <div className="missed">
              <p>
                <strong>{t('These words will come back soon:')}</strong>
              </p>
              <ul className="word-chips">
                {missed.map((w) => (
                  <li key={w.id} className="word-chip is-tricky">
                    {w.en} <span className="chip-tr">· {w.tr}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <button type="button" className="btn btn-primary" onClick={onExit} autoFocus>
            {exam || mode === 'island' ? t('Back to the island') : t('Back to the map')}
          </button>
        </div>
      </div>
    )
  }

  // Leaving the exam half way counts as an attempt, so it cannot be retried right away.
  const leave = () => {
    if (exam && at > 0) onExamDone(false)
    onExit()
  }

  const progress = (at / steps.length) * 100

  return (
    <div className="screen session-screen">
      <header className="session-top">
        <button type="button" className="icon-btn" onClick={leave} aria-label={t('Leave the adventure')}>
          ✕
        </button>
        <div className="session-progress" aria-label={t('Step {n} of {total}', { n: at + 1, total: steps.length })}>
          <span style={{ width: `${progress}%` }} />
        </div>
        <span className={`combo ${combo >= 3 ? 'is-hot' : ''}`} aria-live="polite">
          {combo >= 2 ? t('{n}× combo', { n: combo }) : title}
        </span>
        <span className="session-xp" ref={xpRef} aria-label={t('{n} XP this round', { n: tally.xp })}>
          <span className="coin" aria-hidden="true" />
          <span className="tabular">{tally.xp}</span>
        </span>
      </header>

      <main
        className="session-stage"
        onPointerDown={(e) => {
          tapAt.current = { x: e.clientX, y: e.clientY }
        }}
        onKeyDown={() => {
          tapAt.current = null
        }}
      >
        {burst && (
          <div className={`combo-burst tier-${burst.tier}`} key={burst.n} aria-hidden="true">
            <strong>{[t('Hot streak!'), t('Unstoppable!'), t('Legendary!')][burst.tier - 1]}</strong>
            <span>{t('{n} in a row', { n: burst.combo })}</span>
          </div>
        )}
        {burst?.tier === 3 && <Confetti key={`c-${burst.n}`} />}
        <div className="stage-card" ref={panelRef}>
        {!world && <Companion stage={stage.id} pip={pip} className="pip-perch" />}
        <div className="panel sticker q-panel" key={`${at}-${step.type}`}>
          {step.retry && <span className="retry-tag">{t('Second chance')}</span>}
          {step.practice && <span className="retry-tag">{step.starred ? t('★ Starred · practice') : t('Practice')}</span>}
          {step.exam && (
            <span className="retry-tag">
              {t('Castle exam')} · {at + 1}/{steps.length}
            </span>
          )}
          {step.kind === 'discover' ? (
            <Discover word={word} starred={isStarred(profile, word.id)} onStar={actions.star} onDone={onDiscover} />
          ) : (
            <Question
              word={word}
              type={step.type}
              profile={profile}
              locked={!!feedback}
              onResult={onResult}
              onSwitchType={switchType}
            />
          )}
        </div>
        </div>
      </main>

      {feedback && (
        <div className={`feedback ${feedback.correct ? 'is-right' : 'is-wrong'}`} role="status">
          <div className="feedback-inner">
            <WordPicture word={word} tier={tierOf(profile.cards[word.id])} />
            <div className="feedback-text">
              <strong className="feedback-title">{feedback.title}</strong>
              {feedback.note && <span>{feedback.note}</span>}
              <span className="feedback-word">
                <b>{word.en}</b> = {word.tr} <SpeakerButton text={word.en} />
                <StarButton word={word} on={isStarred(profile, word.id)} onToggle={actions.star} />
              </span>
              <Example word={word} />
            </div>
            <button type="button" className="btn btn-light" onClick={next} autoFocus>
              {t('Continue')}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

// What Pip says after a miss: no blame, the word simply comes back.
const encourage = (t) => [t("Almost! We'll meet this word again."), t('Mistakes help you remember.'), t('No worries, the next one is yours!')]

function grownLine(t, stage) {
  return {
    chick: t('{name} hatched!', { name: MASCOT_NAME }),
    young: t('{name} is a young parrot now!', { name: MASCOT_NAME }),
    captain: t('{name} became a captain!', { name: MASCOT_NAME }),
  }[stage]
}
