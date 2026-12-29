import { useEffect, useRef, useState } from 'react'
import { AIR, AIR_LOSS, bestOf, DIVES, foundAt, gameWords, gameXp, nextRound, rewardsLeft, treasureFor } from '../lib/games.js'
import { comboMilestone, MASCOT_NAME, mascotStage, strongCount } from '../lib/mascot.js'
import { centerOf, flyCoins } from '../lib/juice.js'
import { playMusic, playStinger, trackFor } from '../lib/music.js'
import { play } from '../lib/sound.js'
import { speak, stopSpeaking } from '../lib/speech.js'
import { useT } from '../lib/i18n.js'
import { usePip } from './Companion.jsx'
import Confetti from './Confetti.jsx'
import DiveSea from './DiveSea.jsx'
import Parrot from './Parrot.jsx'
import PlaceLevel from './PlaceLevel.jsx'

const TICK = 100
const SHOW_RIGHT = 450
const SHOW_WRONG = 1500 // long enough to read the right answer; the air waits meanwhile
const LOW_AIR = 10
const SHOW_FIND = 1500
const FINDS = { wreck: 'You found the sunken ship!', pearl: 'You found the giant pearl!' }

const START = { air: AIR, right: 0, treasure: 0, combo: 0, missed: [], recent: [] }

// Treasure dive: Pip dives for a minute of air. Tap the bubble that means the word at the top;
// right answers go deeper and collect treasure, wrong ones cost a little air.
// `place`: how good the pier is ({ level, onImprove }).
// `world`: the game is played on the 3D island, which draws Pip and the scene. The game tells it what
// happens through world.react(mood, say) and world.scene.current.
export default function TreasureDive({ profile, soundOn, onFinish, onExit, world, place }) {
  const t = useT()
  const [phase, setPhase] = useState('ready') // ready → play → done
  const [game, setGame] = useState(START)
  const [round, setRound] = useState(null)
  const [picked, setPicked] = useState(null)
  const [result, setResult] = useState(null)
  const [pip, drawnReact] = usePip()
  const pipReact = world?.react ?? drawnReact
  const treasureRef = useRef(null)
  const words = useRef([])
  const later = useRef(null)
  const stage = mascotStage(strongCount(profile)).id
  const left = rewardsLeft(profile)
  const best = bestOf(profile, 'dive')
  const level = place?.level || 1
  const dive = DIVES[level]
  const depth = game.right * dive.step
  const [find, setFind] = useState(null)
  const seconds = Math.ceil(game.air)

  useEffect(() => () => {
    clearTimeout(later.current)
    stopSpeaking()
  }, [])

  // On the island Pip swims back up at the end.
  useEffect(() => {
    if (world) world.scene.current.depth = phase === 'play' ? depth : 0
  }, [phase, depth])

  // Beginners always see the English word; the others are asked in both directions.
  const ask = (recent, again) => {
    const next = nextRound(words.current, { recent, again, bothWays: profile.level !== 'beginner' })
    setPicked(null)
    setFind(null)
    setRound(next)
    if (soundOn && next.from === 'en') speak(next.word.en)
  }

  const start = () => {
    words.current = gameWords(profile)
    play('tap')
    playMusic(trackFor('dive'))
    setGame(START)
    setResult(null)
    setPhase('play')
    ask([])
  }

  // The air runs only while a question is open and the page is in view.
  const running = phase === 'play' && !picked
  useEffect(() => {
    if (!running) return
    let last = performance.now()
    const id = setInterval(() => {
      const now = performance.now()
      const passed = document.hidden ? 0 : Math.min(1, (now - last) / 1000)
      last = now
      setGame((g) => ({ ...g, air: Math.max(0, g.air - passed) }))
    }, TICK)
    return () => clearInterval(id)
  }, [running])

  useEffect(() => {
    if (running && game.air <= 0) finish(game)
  }, [running, game.air])

  useEffect(() => {
    if (running && seconds <= 5 && seconds > 0) play('tap')
  }, [running, seconds])

  const finish = ({ treasure, right }) => {
    stopSpeaking()
    setResult({ xp: gameXp(profile, right), record: treasure > best, best: Math.max(best, treasure) })
    setPhase('done')
    onFinish({ score: treasure, right })
    if (right) world?.react('cheer')
    if (right && !playStinger('win')) play('fanfare')
  }

  const choose = (opt, el) => {
    if (!running) return
    const { word, from } = round
    const correct = opt.id === word.id
    const combo = correct ? game.combo + 1 : 0
    const treasure = correct ? foundAt(level, game.right + 1) : null
    const loot = correct ? treasureFor(combo) + (treasure?.worth ?? 0) : 0
    const recent = [...game.recent, word.id]
    const missed = correct ? game.missed : [...game.missed.filter((m) => m.word.id !== word.id), { word, at: recent.length }]
    const after = {
      ...game,
      combo,
      recent,
      missed,
      right: game.right + (correct ? 1 : 0),
      treasure: game.treasure + loot,
      air: Math.max(0, game.air - (correct ? 0 : AIR_LOSS)),
    }
    setPicked(opt.id)
    setGame(after)
    if (correct) {
      const tier = comboMilestone(combo)
      play(treasure ? 'fanfare' : tier ? `combo${tier}` : 'correct')
      flyCoins(centerOf(el), treasureRef.current, Math.min(12, loot * 2))
      pipReact(tier || treasure ? 'cheer' : 'happy')
      if (treasure) setFind(treasure)
      if (soundOn && from === 'tr') speak(word.en)
    } else {
      play('wrong')
      pipReact('oops')
    }
    // A missed word gets another chance a few bubbles later.
    const again = missed.find((m) => recent.length - m.at === 3)?.word
    later.current = setTimeout(() => (after.air > 0 ? ask(recent, again) : finish(after)), treasure ? SHOW_FIND : correct ? SHOW_RIGHT : SHOW_WRONG)
  }

  useEffect(() => {
    if (!running) return
    const onKey = (e) => {
      const opt = round.options[Number(e.key) - 1]
      if (opt) choose(opt, document.querySelectorAll('.dive-bubble')[Number(e.key) - 1])
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const diver = !world && (
    <div className="diver">
      <Parrot key={pip.n} stage={stage} mood={phase === 'done' && game.right ? 'cheer' : pip.mood} label={t('{name} the parrot', { name: MASCOT_NAME })} />
    </div>
  )

  return (
    <div className="screen dive-screen">
      {!world && <DiveSea depth={depth} bottom={dive.meters} />}

      <header className="dive-top">
        <button type="button" className="icon-btn" onClick={onExit} aria-label={t('Leave the dive')}>
          ✕
        </button>
        {phase === 'play' && (
          <>
            <div
              className={`dive-air ${game.air <= LOW_AIR ? 'is-low' : ''}`}
              role="timer"
              aria-label={t('{n} seconds of air left', { n: seconds })}
            >
              <span style={{ transform: `scaleX(${game.air / AIR})` }} />
              <b className="tabular">{seconds}</b>
            </div>
            <span className="dive-depth tabular">{depth} m</span>
            <span className="session-xp" ref={treasureRef} aria-label={t('{n} treasure', { n: game.treasure })}>
              <span className="coin" aria-hidden="true" />
              <span className="tabular">{game.treasure}</span>
            </span>
          </>
        )}
      </header>

      {phase === 'ready' && (
        <main className="dive-card">
          <div className="panel sticker end-card">
            {diver}
            <h2 className="title-lg">{t('Treasure dive')}</h2>
            <p>
              {t('Dive with {name}! Tap the bubble that matches the word at the top. Right answers take you deeper, wrong ones cost a little air.', {
                name: MASCOT_NAME,
              })}
            </p>
            <p className="muted">
              {left ? t.plural(left, '{n} more mini game gives XP today.', '{n} more mini games give XP today.') : t("Today's XP games are done. Now play for your record!")}
              {best > 0 && ` ${t('Your record: {n}', { n: best })}`}
            </p>
            <PlaceLevel place={place} />
            <button type="button" className="btn btn-primary" onClick={start} autoFocus>
              {t('Dive!')}
            </button>
          </div>
        </main>
      )}

      {phase === 'play' && round && (
        <main className="dive-play">
          {find && (
            <p className="game-find" role="status">
              <span aria-hidden="true">{find.id === 'wreck' ? '⚓' : '🐚'}</span> {t(FINDS[find.id])} <b className="tabular">+{find.worth}</b>
            </p>
          )}
          <div className="dive-ask">
            {diver}
            <div className="dive-prompt sticker" aria-live="polite">
              <span className="muted">{round.to === 'tr' ? t('Find the Turkish') : t('Find the English')}</span>
              <strong lang={round.from}>{round.word[round.from]}</strong>
            </div>
          </div>
          <div className="dive-bubbles" key={game.recent.length}>
            {round.options.map((opt) => {
              const text = opt[round.to]
              const state = !picked ? '' : opt.id === round.word.id ? 'is-right' : opt.id === picked ? 'is-wrong' : 'is-dim'
              return (
                <button
                  key={opt.id}
                  type="button"
                  lang={round.to}
                  className={`dive-bubble ${text.length > 16 || /\S{11}/.test(text) ? 'is-long' : ''} ${state}`}
                  onClick={(e) => choose(opt, e.currentTarget)}
                  aria-disabled={!!picked}
                >
                  <span>{text}</span>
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
            {diver}
            <h2 className="title-lg">{result.record ? t('New record!') : game.right ? t('Back on the surface!') : t('A short dive this time')}</h2>
            <div className="stat-row">
              <div className="stat stat-mastered">
                <strong className="tabular">{game.treasure}</strong>
                <span>{t('Treasure')}</span>
              </div>
              <div className="stat stat-learning">
                <strong className="tabular">{depth} m</strong>
                <span>{t('Depth')}</span>
              </div>
              {result.xp > 0 && (
                <div className="stat stat-xp">
                  <strong className="tabular">+{result.xp}</strong>
                  <span>XP</span>
                </div>
              )}
            </div>
            {!result.record && result.best > 0 && <p className="muted">{t('Your record: {n}', { n: result.best })}</p>}
            {game.missed.length > 0 && (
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
            )}
            <div className="dive-actions">
              <button type="button" className="btn btn-primary" onClick={start} autoFocus>
                {t('Dive again')}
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
