import { test } from 'node:test'
import assert from 'node:assert/strict'
import { LOOK, randomLook, wearing } from '../src/lib/look.js'
import { mergeProgress, newProgress } from '../src/lib/progress.js'
import { coinsOf } from '../src/lib/village.js'
import { bestStreak, buyPiece, earned, earnPieces, goalOf, GOALS, isSpecial, missingParts, nameOf, newPieces, nextGoal, owns, PRICED } from '../src/lib/wardrobe.js'

const fresh = (xp = 0, extra = {}) => ({
  ...newProgress({ id: 'x', name: 'M', avatar: '🦊', color: '#fff', level: 'beginner', topics: [] }, 1),
  xpLog: { d1: { total: xp, days: {} } },
  village: { at: 1, from: 0, built: {} },
  ...extra,
})
const days = (...list) => ({ d1: { total: 0, days: Object.fromEntries(list.map((d) => [d, 5])) } })

test('every special piece is a real part with a name, and is either bought or earned', () => {
  for (const part of [...Object.keys(PRICED), ...Object.keys(GOALS)]) {
    assert.ok(LOOK.some((l) => l.parts?.includes(part)), part)
    assert.ok(nameOf(part))
    assert.ok(!(part in PRICED && part in GOALS), part)
  }
})

test('a piece costs its price once, and only when there are enough coins', () => {
  const poor = fresh(0)
  assert.equal(buyPiece(poor, 'hat_flowers'), poor)
  const rich = fresh(5000)
  const p = buyPiece(rich, 'hat_flowers', 5)
  assert.equal(coinsOf(p), coinsOf(rich) - PRICED.hat_flowers)
  assert.ok(owns(p, 'hat_flowers'))
  assert.equal(buyPiece(p, 'hat_flowers'), p)
  assert.equal(buyPiece(rich, 'hat_crown'), rich, 'a crown cannot be bought')
})

test('goals bring their piece, which stays when the streak is over', () => {
  const week = ['2027-02-26', '2027-02-27', '2027-02-28', '2027-03-01', '2027-03-02', '2027-03-03', '2027-03-04']
  assert.equal(bestStreak(fresh(0, { xpLog: days(...week.slice(1), '2027-05-01') })), 6)
  assert.deepEqual(earned(fresh(0, { xpLog: days(...week.slice(1)) })), [])
  const p = earnPieces(fresh(0, { xpLog: days(...week) }), 9)
  assert.deepEqual(p.village.wear, { back_cape: { at: 9, price: 0 } })
  assert.ok(owns({ ...p, xpLog: {} }, 'back_cape'))
  assert.equal(earnPieces(p), p)
  assert.deepEqual(earned(fresh(0, { islands: { 'beginner:food': { examPassedAt: 3 } } })), ['hat_crown'])
  assert.deepEqual(earned(fresh(0, { games: { dive: { best: 1, at: 1 }, falling: { best: 1, at: 1 }, memory: { best: 1, at: 1 } } })), ['hat_pirate'])
  assert.deepEqual(earned({ ...fresh(), village: undefined }), [])
})

test('the farm counts its steps, and the closest goal comes first', () => {
  const p = fresh(0, { village: { at: 1, from: 0, built: { animals: { at: 2, price: 0, plot: 'p1', grows: true } }, steps: { animals: { 2: 1, 3: 1, 4: 1 } } } })
  assert.equal(goalOf(p, 'hat_straw').have, 4)
  assert.equal(nextGoal(p).part, 'hat_straw')
  const all = { ...p, village: { ...p.village, wear: Object.fromEntries(Object.keys(GOALS).map((part) => [part, { at: 1, price: 0 }])) } }
  assert.equal(nextGoal(all), null)
})

test('a look tells what is missing, and a surprise only uses what is owned', () => {
  const p = fresh()
  assert.deepEqual(missingParts(p, wearing('@0000000000000', 'hat_crown')), ['hat_crown'])
  for (let i = 0; i < 300; i++) assert.deepEqual(missingParts(p, randomLook(Math.random, (part) => !isSpecial(part))), [])
})

test('two devices keep every piece, and one bought twice is paid once', () => {
  const start = fresh(5000)
  const a = buyPiece(buyPiece(start, 'hat_cat', 10), 'back_guitar', 11)
  const b = buyPiece(start, 'hat_cat', 5)
  const m = mergeProgress(a, b)
  assert.deepEqual(m.village, mergeProgress(b, a).village)
  assert.deepEqual(m.village.wear, { hat_cat: { at: 5, price: 50 }, back_guitar: { at: 11, price: 80 } })
  assert.equal(coinsOf(m), coinsOf(start) - 130)
})

test('an earned piece is news until it was told, a bought or old one is not', () => {
  const day = 86400000
  const p = fresh(0, { village: { at: 1, from: 0, built: {}, wear: { hat_crown: { at: 10 * day, price: 0 }, hat_cat: { at: 10 * day, price: 50 }, back_cape: { at: day, price: 0 } } } })
  assert.deepEqual(newPieces(p, [], 11 * day), ['hat_crown'])
  assert.deepEqual(newPieces(p, ['hat_crown'], 11 * day), [])
  assert.deepEqual(newPieces(fresh(), []), [])
})
