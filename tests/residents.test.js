import assert from 'node:assert/strict'
import test from 'node:test'
import { ALL_DECOR, buyDecor, decorKind, GIFTS, stored } from '../src/lib/decor.js'
import { glossParts } from '../src/lib/gloss.js'
import { finishGame } from '../src/lib/games.js'
import { mergeProgress, newProgress } from '../src/lib/progress.js'
import { hearts, HEARTS, PER_DAY, RESIDENTS, settle, WISH_COINS, wishesOf, wishText, withWishes } from '../src/lib/residents.js'
import { coinsOf, mergeVillage } from '../src/lib/village.js'
import { ALL_ITEMS, TOPICS } from '../src/data/topics.js'
import { BUILDINGS } from '../src/island/buildings.js'

const DAY = '2027-03-04'
const PLOTS = ['p1', 'p2', 'p3', 'p4', 'p5']
const cards = Object.fromEntries(ALL_ITEMS.filter((w) => w.topic === 'food' && w.level === 'beginner').map((w) => [w.id, { box: 5, best: 5, right: 4, wrong: 0, due: 9e15, at: 1 }]))
const island = (topics, more = {}) => ({
  ...newProgress({ id: 'x1', name: 'A', avatar: '🦊', color: '#fff', level: 'beginner', topics: ['food', 'animals', 'daily', 'nature', 'feelings'] }, 1),
  village: { at: 1, from: 0, built: Object.fromEntries(topics.map((t, i) => [t, { at: i + 1, price: 0, plot: PLOTS[i] }])) },
  ...more,
})
const with_ = (p, list) => ({ ...p, village: { ...p.village, wishes: { day: DAY, list } } })
const mark = (p, topic, field, at) => ({ ...p, islands: { ...p.islands, [`beginner:${topic}`]: { ...p.islands[`beginner:${topic}`], [field]: at } } })

test('every topic has a resident with a present of their own', () => {
  assert.deepEqual(Object.keys(RESIDENTS).sort(), TOPICS.map((t) => t.id).sort())
  assert.deepEqual(Object.keys(RESIDENTS).sort(), Object.keys(BUILDINGS).sort())
  const gifts = Object.values(RESIDENTS).map((r) => r.gift)
  assert.deepEqual([...gifts].sort(), GIFTS.map((g) => g.id).sort())
  assert.equal(new Set(ALL_DECOR.map((d) => d.id)).size, ALL_DECOR.length)
  for (const n of Object.values(WISH_COINS)) assert.ok(n >= 5 && n <= 10)
})

test('three residents have a wish every day, only where a building stands', () => {
  assert.equal(withWishes(island([]), { day: DAY }).village.wishes, undefined)
  const one = withWishes(island(['food']), { day: DAY, now: 5 })
  assert.equal(one.village.wishes.list.length, 1)
  assert.equal(withWishes(one, { day: DAY, now: 6 }), one, 'the same day changes nothing')
  // a second building the same day brings a second wish, and the first one stays as it is
  const two = withWishes({ ...one, village: { ...one.village, built: island(['food', 'animals']).village.built } }, { day: DAY, now: 7 })
  assert.deepEqual(two.village.wishes.list[0], one.village.wishes.list[0])
  assert.equal(two.village.wishes.list.length, 2)
  const all = island(['food', 'animals', 'daily', 'nature', 'feelings'], { cards })
  const seen = new Set()
  for (let d = 10; d < 28; d++) {
    const p = withWishes(all, { day: `2027-03-${d}`, now: 5 })
    const { list } = p.village.wishes
    assert.equal(list.length, PER_DAY)
    assert.equal(new Set(list.map((w) => w.topic)).size, PER_DAY)
    // always something to learn, something for the island and a game
    assert.equal(list.filter((w) => w.ask === 'decor').length, 1)
    assert.equal(list.filter((w) => w.ask === 'game').length, 1)
    for (const w of list) seen.add(w.ask + (w.what ?? ''))
    assert.ok(wishesOf(p, `2027-03-${d}`).every((w) => !w.done && !w.ready))
  }
  assert.ok(seen.size > 8, [...seen].join())
  // without the 3D island nothing can be placed, and without words there is no game
  const flat = withWishes(island(['food', 'animals', 'daily']), { day: DAY, world: false })
  assert.deepEqual(flat.village.wishes.list.map((w) => w.ask), ['lesson', 'lesson', 'lesson'])
})

test('a wish is fulfilled by what happens after it was made', () => {
  let p = with_(mark(island(['food', 'animals', 'daily']), 'food', 'lessonAt', 50), [
    { topic: 'food', ask: 'lesson', at: 100 },
    { topic: 'animals', ask: 'game', what: 'dive', at: 100 },
    { topic: 'daily', ask: 'decor', what: 'flowers', at: 100 },
  ])
  p.xpLog = { d: { total: 50, days: {} } }
  const ready = () => wishesOf(p, DAY).map((w) => w.ready)
  assert.deepEqual(ready(), [false, false, false])
  p = mark(p, 'food', 'lessonAt', 101)
  assert.deepEqual(ready(), [true, false, false])
  p = finishGame(p, 'dive', { score: 5, right: 0 }, 'd', DAY, 102)
  assert.equal(ready()[1], false, 'a game without a right answer')
  p = finishGame(p, 'dive', { score: 5, right: 2 }, 'd', DAY, 103)
  p = buyDecor(p, 'a', 'flowers', { x: 1, z: 1, turn: 0 }, 104)
  assert.deepEqual(ready(), [true, true, true])
  const before = coinsOf(p)
  const { profile, thanks, gifts } = settle(p, { day: DAY })
  assert.deepEqual([thanks.length, gifts.length], [3, 0])
  assert.equal(coinsOf(profile), before + 8 + 5 + 10)
  assert.equal(hearts(profile, 'food'), 1)
  assert.equal(settle(profile, { day: DAY }).profile, profile, 'paid once')
})

test('the fifth heart brings the present, once, and it cannot be bought', () => {
  const friends = { food: { a: 8, b: 8, c: 8, d: 8 } }
  const p = with_(island(['food']), [{ topic: 'food', ask: 'story', at: 100 }])
  p.village.friends = friends
  const done = settle(mark(p, 'food', 'storyAt', 200), { day: DAY, now: 300 })
  assert.deepEqual(done.gifts, ['food'])
  assert.equal(hearts(done.profile, 'food'), HEARTS)
  assert.equal(stored(done.profile)[0].kind, 'icecream')
  assert.equal(settle(done.profile, { day: DAY }).profile, done.profile)
  const rich = { ...done.profile, xpLog: { d: { total: 5000, days: {} } } }
  assert.equal(buyDecor(rich, 'n', 'icecream', { x: 0, z: 0, turn: 0 }), rich)
})

test('two devices: hearts and coins of both count, in any order', () => {
  const start = island(['food', 'animals'], { xpLog: {} })
  const a = { ...start, village: { ...start.village, friends: { food: { [DAY]: 8, '2027-03-01': 5 } }, wishes: { day: DAY, list: [{ topic: 'food', ask: 'lesson', at: 9 }] } } }
  const b = { ...start, village: { ...start.village, friends: { food: { [DAY]: 8 }, animals: { [DAY]: 10 } }, wishes: { day: '2027-03-03', list: [] } } }
  const m = mergeProgress(a, b)
  assert.deepEqual(m.village, mergeProgress(b, a).village)
  assert.deepEqual(m.village.friends, { food: { [DAY]: 8, '2027-03-01': 5 }, animals: { [DAY]: 10 } })
  assert.equal(m.village.wishes.day, DAY)
  assert.equal(coinsOf(m), 23)
  const c = { ...a.village, wishes: { day: DAY, list: [{ topic: 'animals', ask: 'lesson', at: 8 }] } }
  assert.deepEqual(mergeVillage(a.village, c), mergeVillage(c, a.village))
  // Firestore refuses undefined
  assert.equal(JSON.stringify(m), JSON.stringify(JSON.parse(JSON.stringify(m))))
  assert.ok(!Object.values(m).includes(undefined))
  assert.ok(!('friends' in mergeVillage(start.village, start.village)))
})

test('every wish reads well and every word of it has a Turkish meaning', () => {
  const asks = [
    ...TOPICS.flatMap((t) => ['lesson', 'story', 'talk'].map((ask) => ({ topic: t.id, ask }))),
    ...['dive', 'falling', 'memory'].map((what) => ({ topic: 'food', ask: 'game', what })),
    ...ALL_DECOR.filter((d) => d.price <= 20).map((d) => ({ topic: 'food', ask: 'decor', what: d.id })),
  ]
  const missing = new Set()
  for (const w of asks)
    for (const level of ['beginner', 'intermediate', 'advanced']) {
      const { en, tr } = wishText(w, level)
      assert.ok(!/[{}]|undefined/.test(en + tr), en + tr)
      for (const part of glossParts(en, w.what ? decorKind(w.what) : null)) if (part.word && !part.tr) missing.add(part.word)
    }
  assert.deepEqual([...missing], [], 'Add these to src/data/glossary.js')
})
