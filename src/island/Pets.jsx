// An animal of the island: how grown it is, and its daily meal of three short word questions.
import { useEffect, useRef, useState } from 'react'
import WordPicture, { preloadPictures } from '../components/WordPicture.jsx'
import { decorKind } from '../lib/decor.js'
import { gameWords, nextRound } from '../lib/games.js'
import { useT } from '../lib/i18n.js'
import { ateToday, BITES, FOOD, mealOf, petStage, timesFed } from '../lib/pets.js'
import { play } from '../lib/sound.js'
import { stopSpeaking } from '../lib/speech.js'
import { GROWS } from '../lib/village.js'
import { Card, Coins } from './Island.jsx'

const PET_STAGES = ['Baby', 'Young', 'Grown up']

const SHOW_RIGHT = 1100
const SHOW_WRONG = 2200 // long enough to read the right answer

const nameOf = (t, kind) => (t.lang === 'tr' ? decorKind(kind).tr : decorKind(kind).en)

// The part of the card of an animal that tells how it is.
export function PetState({ profile, pet, onFeed }) {
  const t = useT()
  const n = timesFed(profile, pet.id)
  const stage = petStage(profile, pet.id)
  const next = GROWS[stage]
  return (
    <div className="pet-state">
      <p>
        <strong>{t(PET_STAGES[stage])}</strong> · {next ? t.plural(next.times - n, '{n} more meal until it grows.', '{n} more meals until it grows.') : t.plural(n, 'Fed {n} time', 'Fed {n} times')}
      </p>
      {ateToday(profile, pet.id) ? (
        <p className="wish-thanks">💛 {t('It is full and happy. It gets hungry again tomorrow.')}</p>
      ) : (
        <button type="button" className="btn btn-primary btn-block" onClick={onFeed}>
          <span aria-hidden="true">{FOOD[pet.kind]}</span> {t('Feed it')}
        </button>
      )}
    </div>
  )
}

// `onBite` makes the animal hop, `onFed` saves the meal; `next` feeds the next hungry one.
export function MealCard({ profile, pet, onSay, onBite, onFed, next, onClose }) {
  const t = useT()
  const words = useRef(null)
  words.current ??= gameWords(profile)
  const recent = useRef([])
  const later = useRef(null)
  const draw = (again) => {
    const round = nextRound(words.current, { recent: recent.current, again, count: 3 })
    recent.current.push(round.word.id)
    preloadPictures([round.word])
    return round
  }
  const [round, setRound] = useState(() => draw())
  const [picked, setPicked] = useState(null)
  const [bites, setBites] = useState(0)
  useEffect(
    () => () => {
      clearTimeout(later.current)
      stopSpeaking()
    },
    [],
  )
  useEffect(() => {
    if (round.from === 'en') onSay(round.word.en)
  }, [round])

  const full = bites === BITES
  const choose = (w) => {
    if (picked) return
    const right = w.id === round.word.id
    setPicked(w.id)
    play(right ? 'correct' : 'wrong')
    if (round.from === 'tr') onSay(round.word.en)
    if (right) onBite()
    later.current = setTimeout(
      () => {
        if (right) {
          setBites(bites + 1)
          if (bites + 1 === BITES) return onFed()
        }
        setPicked(null)
        setRound(draw(right ? null : round.word))
      },
      right ? SHOW_RIGHT : SHOW_WRONG,
    )
  }

  if (full) {
    const { coins, grew } = mealOf(profile, pet.id)
    return (
      <Card title={grew ? `🎉 ${t('It has grown!')}` : `💛 ${t('Yum! Thank you!')}`} onClose={onClose}>
        <p>
          <Coins n={`+${coins}`} />
        </p>
        <PetState profile={profile} pet={pet} />
        {next && (
          <button type="button" className="btn btn-block" onClick={next.go}>
            <span aria-hidden="true">{FOOD[next.kind]}</span> {t('Feed the next one: {name}', { name: nameOf(t, next.kind) })}
          </button>
        )}
      </Card>
    )
  }
  const wrong = picked && picked !== round.word.id
  return (
    <Card title={`${FOOD[pet.kind]} ${t('Feeding time: {name}', { name: nameOf(t, pet.kind) })}`} onClose={onClose} className="is-meal">
      <p className="meal-bites" role="img" aria-label={t('{n} of {all} bites', { n: bites, all: BITES })}>
        {Array.from({ length: BITES }, (_, i) => (
          <span key={i} className={i < bites ? '' : 'is-empty'} aria-hidden="true">
            {FOOD[pet.kind]}
          </span>
        ))}
      </p>
      <p className="meal-word">
        <strong lang={round.from}>{round.word[round.from]}</strong>
        {round.from === 'en' && (
          <button type="button" className="speaker" aria-label={t('Listen')} onClick={() => onSay(round.word.en)}>
            🔊
          </button>
        )}
        {picked && <WordPicture word={round.word} eager />}
      </p>
      <div className="meal-choices">
        {round.options.map((w) => (
          <button key={w.id} type="button" lang={round.to} aria-disabled={!!picked} className={`meal-choice ${!picked ? '' : w.id === round.word.id ? 'is-right' : w.id === picked ? 'is-wrong' : 'is-dim'}`} onClick={() => choose(w)}>
            {w[round.to]}
          </button>
        ))}
      </div>
      <p className="meal-note" role="status">
        {wrong ? t('Not quite. Look at the right answer, then try again.') : ''}
      </p>
    </Card>
  )
}
