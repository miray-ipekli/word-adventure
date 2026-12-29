import assert from 'node:assert/strict'
import test from 'node:test'
import { improve, isRepaired, levelOf, repair, REPAIRS, UPGRADES } from '../src/lib/places.js'
import { DIVES, foundAt } from '../src/lib/games.js'
import { worthOf } from '../src/lib/falling.js'
import { roundSizes } from '../src/lib/memory.js'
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

test('a place is improved twice, for coins and only when it is open', () => {
  const p = start(500)
  assert.deepEqual([levelOf(p, 'dive'), improve(p, 'dive')], [0, p])
  const open = repair(p, 'dive', 10)
  const two = improve(open, 'dive', 11)
  const three = improve(two, 'dive', 12)
  assert.deepEqual([open, two, three].map((q) => levelOf(q, 'dive')), [1, 2, 3])
  assert.equal(coinsOf(three), 500 - REPAIRS.dive - UPGRADES[2] - UPGRADES[3])
  assert.equal(improve(three, 'dive', 13), three)
  assert.equal(levelOf(three, 'falling'), 0)
  const poor = repair(start(60), 'dive', 10)
  assert.equal(improve(poor, 'dive', 11), poor)
  // the free table and a game that was played before can be improved too
  assert.equal(levelOf(improve(buildOn(start(100), 'food', 'p1'), 'memory', 20), 'memory'), 2)
  assert.equal(levelOf(improve({ ...start(100), games: { dive: { best: 0, plays: {} } } }, 'dive', 20), 'dive'), 2)
})

test('two devices: the same improvement is paid once, and different ones add up', () => {
  const base = repair(repair(start(500), 'dive', 10), 'falling', 11)
  const a = improve(improve(base, 'dive', 20), 'dive', 21)
  const b = improve(improve(base, 'dive', 30), 'falling', 31)
  const village = mergeVillage(a.village, b.village)
  assert.deepEqual(village, mergeVillage(b.village, a.village))
  const both = { ...base, village }
  assert.deepEqual([levelOf(both, 'dive'), levelOf(both, 'falling')], [3, 2])
  assert.equal(coinsOf(both), coinsOf(base) - 80 - 160 - 80)
})

test('every level brings something new to its game', () => {
  const found = (level) => Array.from({ length: 30 }, (_, i) => foundAt(level, i + 1)?.id).filter(Boolean)
  assert.deepEqual([1, 2, 3].map(found), [[], ['wreck'], ['wreck', 'pearl']])
  assert.equal(foundAt(2, 10).id, 'wreck')
  for (const { step, meters, finds } of Object.values(DIVES)) assert.ok(meters / step <= 24 && finds.every((f) => f.at < meters))
  const sum = (level) => Array.from({ length: 20 }, (_, i) => worthOf(i + 1, level)).reduce((a, b) => a + b)
  assert.deepEqual([sum(undefined), sum(1), sum(2), sum(3)], [20, 20, 24, 30])
  const words = [...new Map(ALL_ITEMS.filter((w) => w.kind === 'word').map((w) => [w.en, w])).values()]
  assert.deepEqual([1, 2, 3].map((l) => roundSizes(words, l)), [[4, 6, 8], [4, 6, 8, 10], [4, 6, 8, 10, 12]])
})
