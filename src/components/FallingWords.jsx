import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { bestOf, gameWords, gameXp, nextRound, rewardsLeft } from '../lib/games.js'
import { CHOICES, fallSeconds, LIVES, speedOf, worthOf } from '../lib/falling.js'
import { comboMilestone, MASCOT_NAME, mascotStage, strongCount } from '../lib/mascot.js'
import { centerOf, flyCoins } from '../lib/juice.js'
import { playMusic, playStinger, trackFor } from '../lib/music.js'
import { play } from '../lib/sound.js'
import { speak, stopSpeaking } from '../lib/speech.js'
import { useT } from '../lib/i18n.js'
import { usePip } from './Companion.jsx'
import Confetti from './Confetti.jsx'
import { Boat, FallingSky, Parachute } from './FallingScene.jsx'
import Parrot from './Parrot.jsx'
import PlaceLevel from './PlaceLevel.jsx'
import WordPicture, { preloadPictures } from './WordPicture.jsx'

const SHOW_RIGHT = 650
const SHOW_WRONG = 1900 // long enough to read the right meaning
const LATE = 'late' // picked when the crate reached the water without an answer
const START = { lives: LIVES, right: 0, score: 0, combo: 0, missed: [], recent: [] }

function CrateWorth({ n }) {
  const t = useT()
  return (
    <span className="crate-worth">
      <span aria-hidden="true">{n > 2 ? '💎' : '⭐'}</span> {t('Counts {n} times', { n })}
    </span>
  )
}

// Falling words: crates with an English word come down by parachute. Tap the meaning before the
// crate reaches the water. Three lives, and the crates get faster with every five caught.
// `world`: the game is played on the 3D island, which draws Pip and the scene. The game tells it what
// happens through world.react(mood, say) and world.scene.current.
// The word is drawn into world.slot, which hangs on the 3D crate.
// `place`: how good the beach is ({ level, onImprove }).
export default function FallingWords({ profile, soundOn, onFinish, onExit, world, place }) {
  const t = useT()
  const [phase, setPhase] = useState('ready') // ready → play → done
  const [game, setGame] = useState(START)
  const [round, setRound] = useState(null)
  const [picked, setPicked] = useState(null)
  const [result, setResult] = useState(null)
  const [pip, drawnReact] = usePip()
  const pipReact = world?.react ?? drawnReact
  const words = useRef([])
  const upcoming = useRef(null)
  const later = useRef(null)
  const crate = useRef(null)
  const counter = useRef(null)
  const landed = useRef(null)
  const stage = mascotStage(strongCount(profile)).id
  const left = rewardsLeft(profile)
  const best = bestOf(profile, 'falling')
  const speed = speedOf(game.right)

  useEffect(() => () => {
    clearTimeout(later.current)
    stopSpeaking()
  }, [])

  // The crate after this one is chosen early, so that its picture is there when it is answered.
  const draw = (recent, again) => {
    const next = nextRound(words.current, { recent, again, bothWays: false, count: CHOICES })
    preloadPictures([next.word])
    return next
  }

  const ask = (recent, again) => {
    const next = again || !upcoming.current ? draw(recent, again) : upcoming.current
    upcoming.current = draw([...recent, next.word.id])
    setPicked(null)
    const worth = worthOf(recent.length + 1, place?.level)
    setRound({ ...next, worth })
    if (world) Object.assign(world.scene.current, { crate: 'fall', at: 0, worth })
    if (soundOn) speak(next.word.en)
  }

  const start = () => {
    words.current = gameWords(profile)
    play('tap')
    playMusic(trackFor('falling'))
    setGame(START)
    upcoming.current = null
    if (world) world.scene.current.caught = 0
    setPhase('play')
    ask([])
  }

  const finish = ({ right, score }) => {
    stopSpeaking()
    setResult({ xp: gameXp(profile, right), record: score > best, best: Math.max(best, score) })
    setPhase('done')
    onFinish({ score, right })
    if (world) world.scene.current.crate = null
    if (right) world?.react('cheer')
    if (right && !playStinger('win')) play('fanfare')
  }

  // Moves the crate; `at` runs from 0 (clouds) to 1 (water).
  const moveCrate = (at) => {
    if (world) {
      world.scene.current.at = at
      return
    }
    const el = crate.current
    if (el) el.style.transform = `translateY(${at * Math.max(0, el.parentElement.clientHeight - el.offsetHeight)}px)`
  }

  const running = phase === 'play' && !picked
  const choose = (id, el) => {
    if (!running) return
    const { word, worth } = round
    const correct = id === word.id
    const combo = correct ? game.combo + 1 : 0
    const recent = [...game.recent, word.id]
    const missed = correct ? game.missed : [...game.missed.filter((m) => m.word.id !== word.id), { word, at: recent.length }]
    const after = { lives: game.lives - (correct ? 0 : 1), right: game.right + (correct ? 1 : 0), score: game.score + (correct ? worth : 0), combo, recent, missed }
    setPicked(id)
    setGame(after)
    if (world) Object.assign(world.scene.current, { crate: correct ? 'caught' : 'lost', caught: after.right })
    if (correct) {
      const tier = comboMilestone(combo)
      const faster = speedOf(after.right) > speed
      play(worth > 1 ? 'fanfare' : tier ? `combo${tier}` : 'correct')
      flyCoins(centerOf(crate.current ?? el), counter.current, 2 + worth)
      pipReact(tier || faster || worth > 1 ? 'cheer' : 'happy', faster ? t('Faster!') : null)
    } else {
      play('wrong')
      pipReact('oops')
      if (!world) {
        crate.current.style.transition = 'transform 0.35s ease-in'
        moveCrate(1)
      }
    }
    // A missed word gets another chance a few crates later.
    const again = missed.find((m) => recent.length - m.at === 3)?.word
    later.current = setTimeout(() => (after.lives ? ask(recent, again) : finish(after)), correct ? SHOW_RIGHT : SHOW_WRONG)
  }
  landed.current = () => choose(LATE)

  // The fall. It stops by itself while the page is hidden, and a hiccup never eats the time.
  const seconds = fallSeconds(game.right)
  useEffect(() => {
    if (!running) return
    let at = 0
    let last = performance.now()
    let frame = requestAnimationFrame(function step() {
      const now = performance.now()
      at = Math.min(1, at + Math.min(0.25, (now - last) / 1000) / seconds)
      last = now
      moveCrate(at)
      if (at < 1) frame = requestAnimationFrame(step)
      else landed.current()
    })
    return () => cancelAnimationFrame(frame)
  }, [running, round])

  useEffect(() => {
    if (!running) return
    const onKey = (e) => {
      const opt = round.options[Number(e.key) - 1]
      if (opt) choose(opt.id)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const bird = (mood) => !world && (
    <Parrot key={pip.n} stage={stage} mood={mood} label={t('{name} the parrot', { name: MASCOT_NAME })} />
  )
  const caught = picked && picked === round?.word.id
  const prize = { 2: 'is-gold', 5: 'is-treasure' }[round?.worth] ?? ''
  const longest = round ? Math.max(6, ...round.word.en.split(' ').map((s) => s.length)) : 0

  return (
    <div className="screen falling-screen">
      {!world && <FallingSky />}
      <header className="dive-top">
        <button type="button" className="icon-btn" onClick={onExit} aria-label={t('Leave the game')}>
          ✕
        </button>
        {phase === 'play' && (
          <>
            <span className="falling-lives" role="img" aria-label={t.plural(game.lives, '{n} life left', '{n} lives left')}>
              {Array.from({ length: LIVES }, (_, i) => (
                <span key={i} className={i < game.lives ? '' : 'is-lost'}>
                  ❤️
                </span>
              ))}
            </span>
            <span className="falling-speed tabular">{t('Speed {n}', { n: speed })}</span>
            <span className="session-xp" ref={counter} aria-label={t('{n} points', { n: game.score })}>
              <span className="coin" aria-hidden="true" />
              <span className="tabular">{game.score}</span>
            </span>
          </>
        )}
      </header>

      {phase === 'ready' && (
        <main className="dive-card">
          <div className="panel sticker end-card">
            <div className="game-pip" hidden={!!world}>{bird(pip.mood)}</div>
            <h2 className="title-lg">{t('Falling words')}</h2>
            <p>{t('Crates are coming down by parachute! Tap the meaning of the word before the crate reaches the water. You have 3 lives, and the crates get faster.')}</p>
            <p className="muted">
              {left ? t.plural(left, '{n} more mini game gives XP today.', '{n} more mini games give XP today.') : t("Today's XP games are done. Now play for your record!")}
              {best > 0 && ` ${t('Your record: {n}', { n: best })}`}
            </p>
            <PlaceLevel place={place} />
            <button type="button" className="btn btn-primary" onClick={start} autoFocus>
              {t('Start')}
            </button>
          </div>
        </main>
      )}

      {phase === 'play' && round && (
        <main className="falling-play">
          <div className="falling-sky">
            {!world && <div className="falling-boat">
              {pip.say && (
                <p className="falling-say" role="status">
                  {pip.say}
                </p>
              )}
              <div className="falling-captain">{bird(pip.mood)}</div>
              <Boat />
            </div>}
            {!world && <div
              className={`falling-crate ${prize} ${caught ? 'is-caught' : picked ? 'is-lost' : ''}`}
              key={game.recent.length - (picked ? 1 : 0)}
              ref={crate}
            >
              <div className="falling-sway">
                <Parachute />
                {picked && <WordPicture word={round.word} eager />}
                <div className="falling-box" aria-live="polite">
                  {round.worth > 1 && <CrateWorth n={round.worth} />}
                  <strong lang="en" style={{ '--len': longest }}>
                    {round.word.en}
                  </strong>
                </div>
              </div>
            </div>}
            {world?.slot &&
              createPortal(
                <div className={`crate-word ${prize} ${caught ? 'is-caught' : picked ? 'is-lost' : ''}`} key={game.recent.length - (picked ? 1 : 0)} ref={crate}>
                  {round.worth > 1 && <CrateWorth n={round.worth} />}
                  {picked && <WordPicture word={round.word} eager />}
                  <strong lang="en" aria-live="polite">
                    {round.word.en}
                  </strong>
                </div>,
                world.slot,
              )}
          </div>
          <div className="falling-choices">
            {round.options.map((opt) => {
              const state = !picked ? '' : opt.id === round.word.id ? 'is-right' : opt.id === picked ? 'is-wrong' : 'is-dim'
              return (
                <button
                  key={`${game.recent.length - (picked ? 1 : 0)}/${opt.id}`}
                  type="button"
                  lang="tr"
                  className={`falling-choice ${state}`}
                  onClick={(e) => choose(opt.id, e.currentTarget)}
                  aria-disabled={!!picked}
                >
                  {opt.tr}
                </button>
              )
            })}
          </div>
        </main>
      )}

      {phase === 'done' && result && (
        <main className="dive-card">
          {result.record && <Confetti />}
          <div className="panel sticker end-card">
            <div className="game-pip" hidden={!!world}>{bird(game.right ? 'cheer' : pip.mood)}</div>
            <h2 className="title-lg">{result.record ? t('New record!') : game.right ? t('Good catch!') : t('The sea took them all this time')}</h2>
            <div className="stat-row">
              <div className="stat stat-mastered">
                <strong className="tabular">{game.right}</strong>
                <span>{t('Crates')}</span>
              </div>
              {game.score > game.right && (
                <div className="stat stat-mastered">
                  <strong className="tabular">{game.score}</strong>
                  <span>{t('Points')}</span>
                </div>
              )}
              <div className="stat stat-learning">
                <strong className="tabular">{speed}</strong>
                <span>{t('Speed')}</span>
              </div>
              {result.xp > 0 && (
                <div className="stat stat-xp">
                  <strong className="tabular">+{result.xp}</strong>
                  <span>XP</span>
                </div>
              )}
            </div>
            {!result.record && result.best > 0 && <p className="muted">{t('Your record: {n}', { n: result.best })}</p>}
            <div className="missed">
              <strong>{t('Worth another look:')}</strong>
              <ul className="word-chips">
                {game.missed.map(({ word }) => (
                  <li key={word.id} className="word-chip">
                    {word.en} <span className="chip-tr">· {word.tr}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="dive-actions">
              <button type="button" className="btn btn-primary" onClick={start} autoFocus>
                {t('Play again')}
              </button>
              <button type="button" className="btn btn-ghost" onClick={onExit}>
                {world ? t('Back to the island') : t('Back to the island')}
              </button>
            </div>
          </div>
        </main>
      )}
    </div>
  )
}
