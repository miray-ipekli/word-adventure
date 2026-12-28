import assert from 'node:assert/strict'
import test from 'node:test'
import { ALL_ITEMS, TOPICS } from '../src/data/topics.js'
import { awardXp, mergeProgress, newProgress } from '../src/lib/progress.js'
import { applyAnswer, discoverCard } from '../src/lib/srs.js'
import { buildOn, coinsOf, GIFT_MAX, giftOf, growth, hasFlag, isBuilt, layout, nextPrice, openRegions, PRICES, REGIONS, startVillage } from '../src/lib/village.js'

const make = (level = 'intermediate') => newProgress({ id: 'x', name: 'X', avatar: '🦊', color: '#fff', level, topics: ['food', 'tech', 'nature'] }, 1)
const fresh = () => startVillage(make(), 10)
const items = (level = 'intermediate') => ALL_ITEMS.filter((w) => w.topic === 'food' && w.level === level && !w.easy)
const learn = (p, words) => ({ ...p, cards: { ...p.cards, ...Object.fromEntries(words.map((w) => [w.id, applyAnswer(discoverCard(false, 1), true, 2)])) } })

test('a new explorer starts with an empty purse and a first building as a present', () => {
  let p = fresh()
  assert.equal(coinsOf(p), 0)
  assert.equal(nextPrice(p), 0)
  p = buildOn(p, 'food', 'p1', 11)
  assert.ok(isBuilt(p, 'food'))
  assert.equal(nextPrice(p), 30)
  assert.equal(buildOn(p, 'tech', 'p2'), p, 'not enough coins')
})

test('playing earns coins, building spends them, and the price rises up to a limit', () => {
  let p = buildOn(fresh(), 'food', 'p1')
  p = awardXp(p, 152, 'a', '2026-12-28')
  assert.equal(coinsOf(p), 30)
  p = buildOn(p, 'tech', 'p2')
  assert.equal(coinsOf(p), 0)
  assert.equal(buildOn(awardXp(p, 9000, 'a'), 'tech', 'p3').village.built.tech.price, 30, 'a building is paid once')
  p = awardXp(p, 100000, 'a')
  const paid = ['daily', 'travel', 'airport', 'office', 'school', 'nature'].map((id, i) => {
    const price = nextPrice(p)
    p = buildOn(p, id, ['p3', 'p4', 'p5', 'e1', 'e2', 'e3'][i])
    return price
  })
  assert.deepEqual(paid, [45, 60, 75, 90, 90, 90])
})

test('old work turns into a gift with a limit, and is not counted twice', () => {
  const small = startVillage(awardXp(make(), 200, 'a'))
  assert.equal(coinsOf(small), 40)
  const big = startVillage(awardXp(make(), 50000, 'a'))
  assert.equal(giftOf(big.village), GIFT_MAX)
  assert.equal(coinsOf(big), GIFT_MAX)
  assert.equal(GIFT_MAX, PRICES[1] + PRICES[2] + PRICES[3])
  assert.equal(startVillage(awardXp(big, 100, 'a')).village, big.village, 'the gift is given once')
})

test('a conquered topic has its building and flag for free, at any level', () => {
  const p = startVillage({ ...make(), islands: { 'beginner:food': { examPassedAt: 5 } } })
  assert.ok(isBuilt(p, 'food') && hasFlag(p, 'food'))
  assert.equal(nextPrice(p), 0)
  assert.ok(!isBuilt(p, 'tech'))
})

test('a building grows with words answered right and never shrinks', () => {
  const words = items()
  const third = Math.ceil(words.length / 3)
  let p = learn(fresh(), words.slice(0, third - 1))
  assert.deepEqual(growth(p, 'food'), { level: 1, known: third - 1, next: third })
  p = learn(p, words.slice(0, third))
  assert.equal(growth(p, 'food').level, 2)
  const wrong = { ...p, cards: Object.fromEntries(Object.entries(p.cards).map(([id, c]) => [id, applyAnswer(c, false)])) }
  assert.equal(growth(wrong, 'food').level, 2, 'wrong answers')
  assert.equal(growth({ ...p, level: 'advanced' }, 'food').level, 2, 'another level')
  assert.deepEqual(growth(learn(p, words), 'food'), { level: 3, known: words.length, next: null })
})

test('"I know this" alone does not make a building grow', () => {
  const p = { ...fresh(), cards: Object.fromEntries(items().map((w) => [w.id, discoverCard(true)])) }
  assert.deepEqual([growth(p, 'food').level, growth(p, 'food').known], [1, 0])
})

test('two devices keep all buildings in any order, and the purse is never below zero', () => {
  const base = awardXp(buildOn(fresh(), 'food', 'p1', 11), 150, 'a')
  const a = buildOn(base, 'tech', 'p2', 20)
  const b = buildOn(base, 'nature', 'p2', 21)
  const ab = mergeProgress(a, b)
  assert.deepEqual(ab.village, mergeProgress(b, a).village)
  assert.deepEqual(Object.keys(ab.village.built).sort(), ['food', 'nature', 'tech'])
  assert.equal(coinsOf(ab), 0)
  assert.deepEqual(layout(ab), { p1: 'food', p2: 'tech', p3: 'nature' }, 'the later one moves over')
  assert.deepEqual(mergeProgress(ab, a).village, ab.village)
  assert.deepEqual(mergeProgress(make(), a).village, a.village)
  assert.ok(!('village' in mergeProgress(make(), make())))
})

test('a new device that has not seen the old work yet does not turn it all into coins', () => {
  const old = startVillage(awardXp(make(), 50000, 'a'), 30)
  const phone = awardXp(startVillage(make(), 20), 50, 'b')
  assert.equal(coinsOf(mergeProgress(old, phone)), GIFT_MAX + 10)
  assert.equal(coinsOf(mergeProgress(phone, old)), GIFT_MAX + 10)
})

test('a new land opens before the plots run out, until every topic has a place', () => {
  let p = awardXp(fresh(), 100000, 'a')
  const seen = []
  for (const { id } of TOPICS) {
    const open = REGIONS.filter((r) => openRegions(p).includes(r.id))
    const free = open.flatMap((r) => r.plots).filter((x) => !layout(p)[x])
    assert.ok(free.length, id)
    seen.push(open.length)
    p = buildOn(p, id, free.at(-1))
    assert.equal(layout(p)[free.at(-1)], id)
  }
  assert.deepEqual(seen, [1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4])
  assert.equal(Object.keys(layout(p)).length, 16)
})

test('nothing is built twice on a plot, and conquered topics never lose their place to others', () => {
  const old = startVillage({ ...make(), islands: Object.fromEntries(TOPICS.map((t) => ['beginner:' + t.id, { examPassedAt: 5 }])) })
  assert.equal(new Set(Object.values(layout(old))).size, 16)
  assert.equal(openRegions(old).length, 4)
  const some = startVillage({ ...make(), islands: { 'beginner:food': { examPassedAt: 5 } } })
  assert.equal(buildOn(some, 'tech', 'p1'), some)
  assert.deepEqual(layout(buildOn(some, 'tech', 'p4')), { p1: 'food', p4: 'tech' })
})
