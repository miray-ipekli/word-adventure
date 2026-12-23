import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ALL_ITEMS } from '../src/data/topics.js'
import { canPlay, confusable, finishGame, bestOf, gameWords, nextRound, rewardsLeft, treasureFor } from '../src/lib/games.js'
import { mergeProgress, newProgress, todayXp, totalXp } from '../src/lib/progress.js'

const DAY = '2026-12-24'
const base = () => newProgress({ id: 'x', name: 'X', avatar: '🦊', color: '#fff', level: 'beginner', topics: ['animals'] }, 1)
const words = ALL_ITEMS.filter((w) => w.kind === 'word' && w.level === 'beginner')
const phrase = ALL_ITEMS.find((w) => w.kind !== 'word')

test('games only use discovered single words, for the wrong bubbles too', () => {
  const met = words.slice(0, 8)
  const p = { ...base(), cards: Object.fromEntries([...met, phrase, { id: 'gone' }].map((w) => [w.id, { box: 1 }])) }
  const pool = gameWords(p)
  assert.deepEqual(pool.map((w) => w.id).sort(), met.map((w) => w.id).sort())
  for (let i = 0; i < 200; i++) for (const o of nextRound(pool).options) assert.ok(met.includes(o))
  assert.equal(canPlay(gameWords(base())), false)
  assert.equal(canPlay(pool.slice(0, 3)), false)
  assert.equal(canPlay(pool), true)
})

test('a round has exactly one right bubble and never two that could both be right', () => {
  for (let i = 0; i < 500; i++) {
    const { word, options } = nextRound(words)
    assert.equal(options.length, 4)
    assert.equal(options.filter((o) => o.id === word.id).length, 1)
    for (const a of options) for (const b of options) if (a !== b) assert.equal(confusable(a, b), false, `${a.en} / ${b.en}`)
  }
  assert.equal(confusable({ en: 'home', tr: 'ev, yuva' }, { en: 'house', tr: 'ev' }), true)
})

test('the last word does not come straight back, even with four words', () => {
  const few = words.slice(0, 4)
  for (let i = 0; i < 100; i++) assert.notEqual(nextRound(few, { recent: [few[0].id] }).word.id, few[0].id)
})

test('three games a day give XP, later ones only the record, and boxes never move', () => {
  let p = { ...base(), cards: { a: { box: 2 } } }
  for (let i = 0; i < 3; i++) p = finishGame(p, 'dive', { score: 10 + i, right: 5 }, 'd1', DAY)
  assert.equal(todayXp(p, DAY), 30)
  assert.equal(rewardsLeft(p, DAY), 0)
  p = finishGame(p, 'dive', { score: 50, right: 20 }, 'd1', DAY)
  assert.equal(totalXp(p), 30)
  assert.equal(bestOf(p, 'dive'), 50)
  assert.equal(rewardsLeft(p, '2026-12-25'), 3)
  assert.deepEqual(p.cards, { a: { box: 2 } })
})

test('a game without a right answer uses no reward, and XP per game is capped', () => {
  const zero = finishGame(base(), 'dive', { score: 0, right: 0 }, 'd1', DAY)
  assert.equal(rewardsLeft(zero, DAY), 3)
  assert.equal(totalXp(finishGame(base(), 'dive', { score: 99, right: 60 }, 'd1', DAY)), 30)
})

test('two devices merge: best record, and both devices count toward the daily three', () => {
  const a = finishGame(base(), 'dive', { score: 12, right: 6 }, 'd1', DAY)
  const b = finishGame(base(), 'dive', { score: 20, right: 9 }, 'd2', DAY)
  for (const m of [mergeProgress(a, b), mergeProgress(b, a), mergeProgress(mergeProgress(a, b), b)]) {
    assert.equal(bestOf(m, 'dive'), 20)
    assert.equal(rewardsLeft(m, DAY), 1)
  }
  assert.equal(bestOf(mergeProgress(base(), a), 'dive'), 12)
  assert.equal('games' in mergeProgress(base(), base()), false) // Firestore refuses undefined
  const later = finishGame(a, 'dive', { score: 1, right: 1 }, 'd1', '2026-12-25')
  assert.equal(rewardsLeft(mergeProgress(later, a), '2026-12-25'), 2)
})

test('treasure grows with the combo', () => {
  assert.deepEqual([1, 2, 3, 5, 6, 12].map(treasureFor), [1, 1, 2, 2, 3, 3])
})
