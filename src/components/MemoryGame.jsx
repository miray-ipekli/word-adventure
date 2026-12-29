import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { bestOf, gameWords, gameXp, rewardsLeft } from '../lib/games.js'
import { deal, POINTS_PER_PAIR, ROUNDS, roundBonus, roundSizes, starsFor } from '../lib/memory.js'
import { comboMilestone, MASCOT_NAME, mascotStage, strongCount } from '../lib/mascot.js'
import { centerOf, flyCoins } from '../lib/juice.js'
import { playMusic, playStinger, trackFor } from '../lib/music.js'
import { play } from '../lib/sound.js'
import { speak, stopSpeaking } from '../lib/speech.js'
import { useT } from '../lib/i18n.js'
import { usePip } from './Companion.jsx'
import Confetti from './Confetti.jsx'
import Parrot from './Parrot.jsx'
import PlaceLevel from './PlaceLevel.jsx'
import WordPicture, { preloadPictures } from './WordPicture.jsx'

const SHOW_MISS = 1500 // a wrong pair turns back after this, or as soon as another card is tapped
const SHOW_LAST = 1400 // time to read the last pair before the round ends
const START = { score: 0, right: 0, rounds: [], used: [] }

const firstSense = (tr) => tr.split(/[,;(]/)[0].trim()

function Stars({ count }) {
  const t = useT()
  return (
    <span className="memory-stars" role="img" aria-label={t('{n} of 3 stars', { n: count })}>
      {[0, 1, 2].map((k) => (
        <span key={k} className={k < count ? 'is-on' : ''}>
          ★
        </span>
      ))}
    </span>
  )
}

// Memory cards: three growing boards. One card of a pair shows the picture, the other the English
// word. There is no clock; fewer moves give more points.
// `world`: the game is played on the 3D island, which draws Pip and the scene. The game tells it what
// happens through world.react(mood, say).
// The cards are laid into world.slot, on top of the 3D table.
// `place`: how good the table is ({ level, onImprove }).
export default function MemoryGame({ profile, soundOn, onFinish, onExit, world, place }) {
  const t = useT()
  const [phase, setPhase] = useState('ready') // ready → play → between → play … → done
  const [total, setTotal] = useState(START) // finished rounds only
  const [board, setBoard] = useState(null)
  const [open, setOpen] = useState([]) // keys of the turned cards that are not a pair (yet)
  const [found, setFound] = useState([]) // word ids
  const [moves, setMoves] = useState(0)
  const [streak, setStreak] = useState(0)
  const [result, setResult] = useState(null)
  const [pip, drawnReact] = usePip()
  const pipReact = world?.react ?? drawnReact
  const [waiting, setWaiting] = useState(false)
  const words = useRef([])
  const sizes = useRef(ROUNDS)
  const upcoming = useRef(null) // the next board, dealt early so that its pictures are there in time
  const gone = useRef(false)
  const later = useRef(null)
  const scoreRef = useRef(null)
  const stage = mascotStage(strongCount(profile)).id
  const left = rewardsLeft(profile)
  const best = bestOf(profile, 'memory')
  const roundNo = total.rounds.length

  const prepare = (sum) => {
    const next = deal(words.current, sizes.current[sum.rounds.length], sum.used)
    const pictures = next.cards.filter((c) => c.side === 'pic').map((c) => c.word)
    upcoming.current = { board: next, ready: preloadPictures(pictures) }
  }

  const prepareGame = () => {
    words.current = gameWords(profile)
    sizes.current = roundSizes(words.current, place?.level)
    prepare(START)
  }

  useEffect(() => {
    gone.current = false
    prepareGame()
    return () => {
      gone.current = true
      clearTimeout(later.current)
      stopSpeaking()
    }
  }, [])

  const openRound = async (sum) => {
    if (waiting) return
    const { board: next, ready } = upcoming.current
    setWaiting(true)
    await ready
    if (gone.current) return
    setWaiting(false)
    setTotal(sum)
    setBoard(next)
    setOpen([])
    setFound([])
    setMoves(0)
    setStreak(0)
    setPhase('play')
  }

  const start = () => {
    play('tap')
    playMusic(trackFor('memory'))
    openRound(START)
  }

  const finish = (sum) => {
    setTotal(sum)
    setResult({ xp: gameXp(profile, sum.right), record: sum.score > best, best: Math.max(best, sum.score) })
    setPhase('done')
    prepareGame() // in case of another game
    world?.react('cheer')
    onFinish({ score: sum.score, right: sum.right })
    if (!playStinger('win')) play('fanfare')
  }

  const endRound = (usedMoves) => {
    const { pairs, ids } = board
    const sum = {
      score: total.score + pairs * POINTS_PER_PAIR + roundBonus(pairs, usedMoves),
      right: total.right + pairs,
      rounds: [...total.rounds, { pairs, moves: usedMoves, stars: starsFor(pairs, usedMoves) }],
      used: [...total.used, ...ids],
    }
    if (sum.rounds.length >= sizes.current.length) return finish(sum)
    setTotal(sum)
    setPhase('between')
    prepare(sum)
    world?.react('cheer')
    play('unlock')
  }

  // Leaving in the middle keeps the rounds that were finished.
  const leave = () => {
    clearTimeout(later.current)
    if ((phase === 'play' || phase === 'between') && total.right) onFinish({ score: total.score, right: total.right })
    onExit()
  }

  const turn = (card, el) => {
    if (found.includes(card.word.id) || (open.length === 1 && open[0] === card.key)) return
    clearTimeout(later.current)
    if (soundOn && card.side === 'en') speak(card.word.en)
    play('tap')
    // First card of a move; a wrong pair that is still showing turns back right away.
    if (open.length !== 1) return setOpen([card.key])

    const first = board.cards.find((c) => c.key === open[0])
    const used = moves + 1
    setMoves(used)
    if (first.word.id !== card.word.id) {
      setOpen([first.key, card.key])
      setStreak(0)
      pipReact('oops')
      later.current = setTimeout(() => setOpen([]), SHOW_MISS)
      return
    }
    const nowFound = [...found, card.word.id]
    const tier = comboMilestone(streak + 1)
    setOpen([])
    setFound(nowFound)
    setStreak(streak + 1)
    play(tier ? `combo${tier}` : 'correct')
    pipReact(tier ? 'cheer' : 'happy')
    flyCoins(centerOf(el), scoreRef.current, 2)
    if (soundOn && card.side === 'pic') speak(card.word.en)
    if (nowFound.length === board.pairs) later.current = setTimeout(() => endRound(used), SHOW_LAST)
  }

  const bird = (mood) => !world && (
    <Parrot key={pip.n} stage={stage} mood={mood} label={t('{name} the parrot', { name: MASCOT_NAME })} />
  )
  const last = found.length ? board.cards.find((c) => c.word.id === found[found.length - 1]).word : null
  const lastRound = total.rounds[roundNo - 1]

  const cards = () => (
    <div className={`memory-board pairs-${board.pairs}`} key={roundNo}>
      {board.cards.map((card, i) => {
        const { word, side } = card
        const isFound = found.includes(word.id)
        const isOpen = isFound || open.includes(card.key)
        const missed = !isFound && open.length === 2 && isOpen
        const longest = Math.max(...word.en.split(' ').map((s) => s.length))
        return (
          <button
            key={card.key}
            type="button"
            className={`memory-card ${isOpen ? 'is-open' : ''} ${isFound ? 'is-found' : ''} ${missed ? 'is-missed' : ''}`}
            style={{ '--i': i }}
            onClick={(e) => turn(card, e.currentTarget)}
            aria-disabled={isFound}
            aria-label={
              !isOpen ? t('Card {n}, face down', { n: i + 1 }) : side === 'en' ? word.en : t('Picture: {word}', { word: word.tr })
            }
          >
            <span className="memory-flip" aria-hidden="true">
              <span className="memory-back">
                <svg viewBox="0 0 48 48">
                  <circle cx="24" cy="24" r="19" fill="none" stroke="currentColor" strokeWidth="2.5" />
                  <path d="M24 3 L29 24 L24 45 L19 24 Z M3 24 L24 19 L45 24 L24 29 Z" fill="currentColor" />
                  <circle cx="24" cy="24" r="3" fill="#0b6f8f" />
                </svg>
              </span>
              <span className="memory-face">
                {side === 'en' ? (
                  <strong lang="en" style={{ '--len': Math.max(longest, 5) }}>
                    {word.en}
                  </strong>
                ) : (
                  <>
                    <WordPicture word={word} eager />
                    {/* A wrong pair tells what the picture means, so the next try is not a guess. */}
                    {(isFound || missed) && <small lang="tr">{firstSense(word.tr)}</small>}
                  </>
                )}
              </span>
            </span>
          </button>
        )
      })}
    </div>
  )

  return (
    <div className="screen memory-screen">
      <header className="dive-top">
        <button type="button" className="icon-btn" onClick={leave} aria-label={t('Leave the game')}>
          ✕
        </button>
        {phase === 'play' && (
          <>
            <span className="memory-info tabular">{t('Round {n} of {total}', { n: roundNo + 1, total: sizes.current.length })}</span>
            <span className="memory-info memory-moves tabular">{t.plural(moves, '{n} move', '{n} moves')}</span>
            <span className="session-xp" ref={scoreRef} aria-label={t('{n} points', { n: total.score + found.length * POINTS_PER_PAIR })}>
              <span className="coin" aria-hidden="true" />
              <span className="tabular">{total.score + found.length * POINTS_PER_PAIR}</span>
            </span>
          </>
        )}
      </header>

      {phase === 'ready' && (
        <main className="dive-card">
          <div className="panel sticker end-card">
            <div className="memory-pip" hidden={!!world}>{bird(pip.mood)}</div>
            <h2 className="title-lg">{t('Memory cards')}</h2>
            <p>{t('Turn two cards at a time and match each picture with its English word. Take your time: the fewer moves you need, the more points you get.')}</p>
            <p className="muted">
              {left ? t.plural(left, '{n} more mini game gives XP today.', '{n} more mini games give XP today.') : t("Today's XP games are done. Now play for your record!")}
              {best > 0 && ` ${t('Your record: {n}', { n: best })}`}
            </p>
            <PlaceLevel place={place} />
            <button type="button" className="btn btn-primary" onClick={start} aria-disabled={waiting} autoFocus>
              {waiting ? t('Shuffling…') : t('Start')}
            </button>
          </div>
        </main>
      )}

      {phase === 'play' && (
        <main className="memory-play">
          <div className="memory-say">
            <div className="memory-pip" hidden={!!world}>{bird(pip.mood)}</div>
            <p className="sticker" role="status">
              {last ? (
                <>
                  <strong lang="en">{last.en}</strong> <span lang="tr">{last.tr}</span>
                </>
              ) : (
                t('Find the picture and its word!')
              )}
            </p>
          </div>
          {!world ? cards() : world.slot && createPortal(cards(), world.slot)}
        </main>
      )}

      {phase === 'between' && (
        <main className="dive-card">
          <div className="panel sticker end-card">
            <div className="memory-pip" hidden={!!world}>{bird('cheer')}</div>
            <h2 className="title-lg">{t('Round {n} done!', { n: roundNo })}</h2>
            <Stars count={lastRound.stars} />
            <p>
              {t('{pairs} pairs in {moves} moves', lastRound)} · {t('{n} points', { n: total.score })}
            </p>
            <div className="dive-actions">
              <button type="button" className="btn btn-primary" onClick={() => openRound(total)} autoFocus>
                {waiting ? t('Shuffling…') : t('Next round: {n} pairs', { n: sizes.current[roundNo] })}
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => finish(total)}>
                {t('Finish here')}
              </button>
            </div>
          </div>
        </main>
      )}

      {phase === 'done' && result && (
        <main className="dive-card">
          {result.record && <Confetti />}
          <div className="panel sticker end-card">
            <div className="memory-pip" hidden={!!world}>{bird('cheer')}</div>
            <h2 className="title-lg">{result.record ? t('New record!') : t('All pairs found!')}</h2>
            <ol className="memory-rounds">
              {total.rounds.map((r, i) => (
                <li key={i}>
                  <span>{t('{pairs} pairs in {moves} moves', r)}</span>
                  <Stars count={r.stars} />
                </li>
              ))}
            </ol>
            <div className="stat-row">
              <div className="stat stat-mastered">
                <strong className="tabular">{total.score}</strong>
                <span>{t('Points')}</span>
              </div>
              <div className="stat stat-learning">
                <strong className="tabular">{total.right}</strong>
                <span>{t('Pairs')}</span>
              </div>
              {result.xp > 0 && (
                <div className="stat stat-xp">
                  <strong className="tabular">+{result.xp}</strong>
                  <span>XP</span>
                </div>
              )}
            </div>
            {!result.record && <p className="muted">{t('Your record: {n}', { n: result.best })}</p>}
            <div className="dive-actions">
              <button type="button" className="btn btn-primary" onClick={start} autoFocus>
                {waiting ? t('Shuffling…') : t('Play again')}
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
