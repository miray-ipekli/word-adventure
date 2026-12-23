import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as F from '../src/lib/family.js'
import { awardXp, mergeProgress, newProgress } from '../src/lib/progress.js'

const DAY = '2026-12-23' // a Wednesday
const WEEK = '2026-12-21'
const who = (id, xp = 0, day = DAY) => {
  const p = newProgress({ id, name: id, avatar: '🦊', color: '#fff', level: 'beginner', topics: [] }, 1)
  return xp ? awardXp(p, xp, 'dev-' + id, day) : p
}
const card = (p) => ({ id: p.id, name: p.name, ...F.familyFields(p, DAY) })

test('weeks run from Monday to Sunday, also over New Year', () => {
  assert.equal(F.weekOf('2026-12-21'), WEEK)
  assert.equal(F.weekOf('2026-12-27'), WEEK)
  assert.equal(F.weekOf('2026-12-28'), '2026-12-28')
  assert.equal(F.weekOf('2027-01-03'), '2026-12-28')
  assert.equal(F.daysLeft('2026-12-21'), 7)
  assert.equal(F.daysLeft('2026-12-27'), 1)
  let p = who('a', 10, '2026-12-20')
  for (const [d, xp] of [['2026-12-21', 5], ['2026-12-27', 7], ['2026-12-28', 100]]) p = awardXp(p, xp, 'other', d)
  assert.equal(F.weekXp(p, WEEK), 12)
})

test('the goal is 150 XP for everyone who played; the others do not hold the family back', () => {
  const me = who('me', 100)
  const status = (...others) => F.weekStatus(F.familyCards(others.map(card), me, DAY), WEEK)
  assert.deepEqual([status().goal, status().reached], [150, false])
  const two = status(who('b', 200), who('idle'))
  assert.deepEqual([two.goal, two.total, two.reached], [300, 300, true])
  assert.deepEqual(two.members.map((m) => m.id), ['b', 'me'])
  assert.equal(F.weekStatus([], WEEK).reached, false)
})

test('this device counts the explorer as they are now, not as the cloud last saw them', () => {
  const me = who('me', 100)
  assert.equal(F.weekStatus(F.familyCards([card(who('me', 40))], me, DAY), WEEK).total, 100)
})

test('a won week stays won after a late joiner raises the goal, and others copy it', () => {
  let me = who('me', 160)
  assert.deepEqual(F.newWins(me, F.familyCards([], me, DAY), DAY), { add: [WEEK], celebrate: [WEEK] })
  me = F.recordWins(me, [WEEK], 5)
  const late = who('late', 5)
  const cards = F.familyCards([card(me)], late, DAY)
  assert.equal(F.weekStatus(cards, WEEK).reached, false)
  assert.deepEqual(F.wonWeeks(cards, DAY), [WEEK])
  assert.deepEqual(F.newWins(me, F.familyCards([card(late)], me, DAY), DAY).add, [])
  // months later the win is copied quietly
  assert.deepEqual(F.newWins(late, cards, '2027-03-03'), { add: [WEEK], celebrate: [] })
})

test('weeks before the feature and nonsense in the cloud never count', () => {
  const me = who('me', 900, '2026-12-16')
  assert.deepEqual(F.wonWeeks(F.familyCards([], me, DAY), DAY), [])
  const bad = [
    { id: 'x', weeks: { [WEEK]: 'lots' }, wins: ['2030-01-07', '2026-12-14', '2026-12-23', 'hello', 7] },
    { id: 'y', weeks: { [WEEK]: -5 }, wins: 'no' },
    { id: 'z' },
  ]
  assert.deepEqual(F.wonWeeks(bad, DAY), [])
  assert.equal(F.weekStatus(bad, WEEK).total, 0)
})

test('won weeks survive a merge and stay out of explorers without any', () => {
  const a = F.recordWins(who('a'), ['2026-12-21'], 1)
  const b = F.recordWins(who('a'), ['2026-12-28'], 2)
  assert.deepEqual(Object.keys(mergeProgress(a, b).wins).sort(), ['2026-12-21', '2026-12-28'])
  assert.equal('wins' in mergeProgress(who('a'), who('a')), false)
})

test('the collection fills piece by piece and then starts doubling', () => {
  const n = F.PIECES.length
  assert.deepEqual(F.collection(2).map((p) => p.found).slice(0, 3), [1, 1, 0])
  assert.equal(F.collection(n + 1)[0].found, 2)
  assert.equal(F.pieceOf(0), null)
  assert.equal(F.pieceOf(n + 1).name, F.PIECES[0].name)
})
