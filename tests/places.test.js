import assert from 'node:assert/strict'
import test from 'node:test'
import { isRepaired, repair, REPAIRS } from '../src/lib/places.js'
import { withWishes } from '../src/lib/residents.js'
import { ALL_ITEMS } from '../src/data/topics.js'
import { buildOn, coinsOf, mergeVillage, startVillage } from '../src/lib/village.js'

const start = (coins = 0) => ({ ...startVillage({ id: 'me', level: 'beginner', custom: [], removed: {}, starred: {}, xpLog: {}, islands: {}, cards: {}, topics: [] }, 1), xpLog: { d: { total: coins * 5, days: {} } } })

test('the cards open with the first building, the other two are repaired for coins', () => {
  const p = start(60)
  for (const game of ['memory', 'falling', 'dive']) assert.equal(isRepaired(p, game), false, game)
  assert.equal(isRepaired(buildOn(p, 'food', 'p1'), 'memory'), true)
  assert.equal(repair(p, 'memory'), p)
  const q = repair(p, 'falling', 10)
  assert.deepEqual([isRepaired(q, 'falling'), isRepaired(q, 'dive'), coinsOf(q)], [true, false, 60 - REPAIRS.falling])
  assert.equal(repair(q, 'falling', 11), q)
  assert.equal(repair(q, 'dive', 11), q, 'too dear')
})

test('a game that was played before stays open for free', () => {
  const p = { ...start(5), games: { dive: { best: 0, plays: {} } } }
  assert.equal(isRepaired(p, 'dive'), true)
  assert.equal(repair(p, 'dive'), p)
})

test('two devices: a repair on either one counts once', () => {
  const a = repair(start(100), 'dive', 10)
  const b = repair(repair(start(100), 'dive', 20), 'falling', 21)
  const village = mergeVillage(a.village, b.village)
  assert.deepEqual(village, mergeVillage(b.village, a.village))
  assert.equal(coinsOf({ ...start(100), village }), 100 - REPAIRS.dive - REPAIRS.falling)
  assert.equal('games' in mergeVillage(start().village, start().village), false)
})

test('residents only ask for games that are open', () => {
  const cards = Object.fromEntries(ALL_ITEMS.filter((w) => w.level === 'beginner' && w.topic === 'food').map((w) => [w.id, { box: 3, best: 3, right: 2, wrong: 0, due: 1, at: 1 }]))
  let p = start(500)
  for (const [i, topic] of ['food', 'animals', 'daily'].entries()) p = buildOn({ ...p, cards }, topic, `p${i + 1}`)
  const asked = new Set()
  for (let d = 1; d <= 28; d++) for (const w of withWishes(p, { day: `2027-02-${String(d).padStart(2, '0')}` }).village.wishes.list) if (w.ask === 'game') asked.add(w.what)
  assert.deepEqual([...asked], ['memory'])
})
