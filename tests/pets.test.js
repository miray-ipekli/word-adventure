import assert from 'node:assert/strict'
import test from 'node:test'
import { DECOR, PRIZES, storeDecor } from '../src/lib/decor.js'
import { ateToday, cleanName, feed, FOOD, hungryPets, mealOf, nameIdeas, namePet, NAMES, petName, petStage, timesFed } from '../src/lib/pets.js'
import { coinsOf, mergeVillage, startVillage } from '../src/lib/village.js'

const animal = (kind, out = true) => ({ kind, price: 0, at: 1, x: 1, z: 5, turn: 0, out, moved: 1 })
const start = (decor) => {
  const p = startVillage({ xpLog: {}, islands: {}, cards: {}, topics: [] }, 1)
  return { ...p, village: { ...p.village, decor } }
}
const day = (n) => `2027-03-${String(n).padStart(2, '0')}`

test('every animal of the shop and the pony has its food', () => {
  assert.deepEqual(Object.keys(FOOD).sort(), [...DECOR.filter((d) => d.group === 'animals').map((d) => d.id), PRIZES.find((p) => p.set === 'animals').id].sort())
})

test('an animal eats once a day, and only on the island', () => {
  let p = start({ a: animal('cat'), b: animal('dog', false), c: animal('bench') })
  assert.deepEqual(hungryPets(p, day(1)).map((d) => d.id), ['a'])
  p = feed(p, 'a', day(1))
  assert.deepEqual([ateToday(p, 'a', day(1)), hungryPets(p, day(1)).length, coinsOf(p)], [true, 0, 2])
  assert.equal(feed(p, 'a', day(1)), p)
  for (const id of ['b', 'c', 'nobody']) assert.equal(feed(p, id, day(1)), p, id)
  assert.equal(hungryPets(p, day(2)).length, 1)
})

test('it is young after 3 meals and grown up after 10, with coins for both', () => {
  let p = start({ a: animal('cat') })
  const stages = []
  const coins = []
  for (let n = 1; n <= 11; n++) {
    p = feed(p, 'a', day(n * 2)) // days in between do no harm
    stages.push(petStage(p, 'a'))
    coins.push(mealOf(p, 'a').coins)
  }
  assert.deepEqual(stages, [0, 0, 1, 1, 1, 1, 1, 1, 1, 2, 2])
  assert.deepEqual(coins, [2, 2, 12, 2, 2, 2, 2, 2, 2, 27, 2])
  assert.equal(coinsOf(p), coins.reduce((a, b) => a + b))
  assert.equal(timesFed(storeDecor(p, 'a'), 'a'), 11)
})

test('two devices: the meals of one day count once, others add up', () => {
  const p = feed(start({ a: animal('cat') }), 'a', day(1))
  const one = feed(p, 'a', day(2))
  const two = feed(feed(p, 'a', day(2)), 'a', day(3))
  const village = mergeVillage(one.village, two.village)
  assert.deepEqual(village, mergeVillage(two.village, one.village))
  assert.equal(coinsOf({ ...p, village }), 3 * 2 + 10)
  assert.equal('fed' in mergeVillage(start({}).village, start({}).village), false)
})

test('names: tidy, for animals only, and the latest one wins on two devices', () => {
  const p = start({ a: animal('cat'), b: animal('bench') })
  const one = namePet(p, 'a', '  Boncuk   the  Great cat ', 10)
  assert.equal(petName(one, 'a'), 'Boncuk the G')
  assert.equal(namePet(one, 'a', 'Boncuk the G', 11), one)
  for (const [id, name] of [['a', '   '], ['b', 'Woody'], ['x', 'Nobody']]) assert.equal(namePet(p, id, name), p)
  const two = namePet(p, 'a', 'Pamuk', 20)
  const village = mergeVillage(one.village, two.village)
  assert.deepEqual(village, mergeVillage(two.village, one.village))
  assert.equal(petName({ village }, 'a'), 'Pamuk')
  assert.equal(petName(storeDecor(two, 'a'), 'a'), 'Pamuk')
  assert.equal('pets' in mergeVillage(p.village, p.village), false)
})

test('ideas for names are short, all of them come up, and none is taken twice', () => {
  assert.ok(NAMES.every((n) => cleanName(n) === n))
  const p = namePet(start({ a: animal('cat') }), 'a', NAMES[0], 1)
  const seen = new Set([0, 1, 2, 3, 4].flatMap((turn) => nameIdeas(p, turn)))
  assert.deepEqual([...seen].sort(), NAMES.slice(1).sort())
})
