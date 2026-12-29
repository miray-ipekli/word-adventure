import assert from 'node:assert/strict'
import test from 'node:test'
import { moveDecor, onSale, standing, stored, WEEKLY } from '../src/lib/decor.js'
import { canPlace, freeSpot } from '../src/island/placing.js'
import { MERCHANT, PIER, shore } from '../src/island/terrain.js'
import { coinsOf, mergeVillage, startVillage, TASK_COINS } from '../src/lib/village.js'
import { did, prizeOf, settleWeek, themeOf, THEMES, weekState, wonThemes } from '../src/lib/week.js'

const W = '2026-12-28' // sailors: 3 days, 3 games, 3 sessions
const start = (days = []) => ({ ...startVillage({ xpLog: {}, islands: {}, cards: {}, topics: [] }, 1), xpLog: { d1: { total: days.length * 10, days: Object.fromEntries(days.map((d) => [d, 10])) } } })
const three = ['2026-12-28', '2026-12-30', '2027-01-03']
const full = () => did(did(start(three), { session: 3 }, 'd1', W), { game: 3, right: 9 }, 'd1', W)

test('the themes go round, each with three tasks and its own present', () => {
  assert.equal(themeOf(W).id, 'sailors')
  assert.equal(themeOf('2027-01-04').id, 'garden')
  assert.equal(themeOf('2027-02-22').id, 'sailors')
  assert.equal(themeOf('2026-12-21').id, 'knights')
  assert.deepEqual(THEMES.map((x) => x.id), WEEKLY.map((d) => d.week))
  for (const theme of THEMES) {
    assert.equal(Object.keys(theme.tasks).length, 3)
    assert.ok(theme.tasks.days <= 4, 'nobody has to play every day')
    const d = prizeOf(theme)
    assert.ok(!onSale(d) && d.en && d.tr && freeSpot(d.id, 0, 3, { open: ['first'], others: [] }), d.id)
  }
})

test('days, sessions and games count, but only those of this week', () => {
  let p = start(['2026-12-27', '2026-12-28', '2026-12-29'])
  p = did(p, { session: 5 }, 'd1', '2026-12-27')
  p = did(p, { session: 1 }, 'd1', '2026-12-29')
  p = did(p, {}, 'd1', '2026-12-29')
  assert.deepEqual(weekState(p, '2026-12-29').tasks.map((x) => [x.what, x.n, x.done]), [['days', 2, false], ['game', 0, false], ['session', 1, false]])
  assert.equal(did(p, { game: 1 }, 'd2', '2026-12-20'), p, 'a clock that is behind changes nothing')
})

test('every task pays once, and the third one brings the present', () => {
  const p = did(start(three.slice(0, 1)), { session: 3 }, 'd1', W)
  const one = settleWeek(p, { day: W, now: 5 })
  assert.deepEqual([one.tasks, one.won], [1, null])
  assert.equal(coinsOf(one.profile), coinsOf(p) + TASK_COINS)
  assert.equal(settleWeek(one.profile, { day: W }).profile, one.profile)
  const all = settleWeek(full(), { day: '2027-01-03', now: 6 })
  assert.deepEqual([all.tasks, all.won], [3, W])
  assert.deepEqual(stored(all.profile).map((d) => d.kind), ['lighthouse'])
  assert.deepEqual([...wonThemes(all.profile)], ['sailors'])
  assert.equal(settleWeek(all.profile, { day: '2027-01-03' }).profile, all.profile)
  assert.equal(weekState(all.profile, '2027-01-03').won, true)
  assert.equal(settleWeek({ xpLog: {} }).tasks, 0)
})

test('a week that ended before the island was opened still counts', () => {
  const late = settleWeek(full(), { day: '2027-01-05', now: 7 })
  assert.deepEqual([late.tasks, late.won], [3, W])
  assert.equal(weekState(late.profile, '2027-01-05').theme.id, 'garden')
  assert.equal(weekState(late.profile, '2027-01-05').won, false)
})

test('two devices: their work adds up, and a present that stands on one is not put away by the other', () => {
  const a = did(start(three), { session: 2, game: 1 }, 'd1', W)
  const b = did(did(start(three), { session: 1 }, 'd2', W), { game: 2 }, 'd2', W)
  const both = (x, y) => {
    const v = mergeVillage(x.village, y.village)
    assert.deepEqual(v, mergeVillage(y.village, x.village))
    assert.deepEqual(v, mergeVillage(v, x.village))
    return { ...x, village: v }
  }
  assert.equal(weekState(both(a, b), W).won, true)
  const one = settleWeek(both(a, b), { day: W, now: 100 }).profile
  const placed = moveDecor(one, `week-${W}`, { x: 1, z: 5, turn: 0 }, Date.UTC(2027, 0, 2))
  const two = settleWeek(both(a, b), { day: W, now: 900 }).profile
  const merged = both(placed, two)
  assert.ok(standing(merged).some((d) => d.kind === 'lighthouse'))
  assert.equal(coinsOf(merged), coinsOf(one))
  const next = did(start(), { game: 1 }, 'd1', '2027-01-05')
  assert.equal(both(a, next).village.week.id, '2027-01-04')
})

test('the boat lies in the water, clear of the pier, and nothing can be put on top of it', () => {
  for (let k = -1.7; k <= 1.7; k += 0.2) assert.ok(shore(MERCHANT.x + Math.cos(MERCHANT.turn) * k, MERCHANT.z - Math.sin(MERCHANT.turn) * k) < -0.6)
  assert.ok(Math.hypot(MERCHANT.x - PIER.x, MERCHANT.z - PIER.z) > 3.4)
  assert.equal(canPlace('boat', MERCHANT.x, MERCHANT.z, { open: ['first'] }), false)
})
