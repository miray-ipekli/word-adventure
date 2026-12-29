import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { mergeProgress } from '../src/lib/progress.js'
import { coinsOf, GIFT_COINS, VISIT_COINS } from '../src/lib/village.js'
import { DECOR } from '../src/lib/decor.js'
import { heartsOf, newGifts, PRESENTS, readView, receive, viewOf, visited, visitQuestions, wentTo } from '../src/lib/visit.js'

const NOW = Date.parse('2027-01-05T12:00:00Z')
const DAY = '2027-01-05'
const duck = { kind: 'duck', price: 0, at: 1, moved: 1, out: true, x: 2, z: 3, turn: 0 }
const person = (village = {}) => ({
  id: 'me', name: 'Secretname', avatar: '🦊', cards: { hidden: { box: 5, right: 9 } }, custom: [{ id: 'c1', en: 'secretword' }], xpLog: { a: { total: 500, days: {} } },
  village: { at: 1, from: 0, built: { animals: { at: 1, price: 0, plot: 'p1' } }, decor: { d1: duck }, pets: { d1: { name: 'Secretpet', at: 1 } }, ...village },
})
const gift = (from, day = DAY, kind = 'flower') => ({ from, day, kind })

test('the shared view shows the island, and nothing private', () => {
  const view = viewOf(person())
  assert.equal(view.plots[0].topic, 'animals')
  assert.equal(view.decor[0].kind, 'duck')
  assert.doesNotMatch(JSON.stringify(view), /secret|hidden/i)
  const rules = readFileSync('firestore.rules', 'utf8')
  const allowed = rules.match(/d\.view\.keys\(\)\.hasOnly\(\[([^\]]*)/)[1]
  assert.deepEqual(Object.keys(view).sort(), [...allowed.matchAll(/'(\w+)'/g)].map((m) => m[1]).sort())
  for (const p of PRESENTS) assert.match(rules, new RegExp(`'${p.id}'`))
  assert.equal(JSON.stringify(view).includes('undefined'), false)
})

test('a view survives the way through the cloud, and a broken one cannot break the game', () => {
  const view = readView(JSON.parse(JSON.stringify(viewOf(person()))))
  assert.equal(view.plots.p1.topic, 'animals')
  assert.equal(view.decor.length, 1)
  assert.equal(readView(null), null)
  const bad = readView({ look: '<b>', pip: 'x', hearts: -4, open: 'all', plots: [null, { id: 'p1', topic: 'constructor' }, { id: 'zz', topic: 'food' }], games: 3, decor: [null, { kind: 'nope', x: 1, z: 1, turn: 0 }, { kind: 'duck', x: 'a' }] })
  assert.deepEqual([bad.look, bad.hearts, bad.open, bad.plots, bad.decor], [null, 0, ['first'], {}, []])
  assert.equal(readView({ decor: Array(500).fill({ kind: 'duck', x: 1, z: 1, turn: 0 }) }).decor.length, 80)
})

test('three questions, each with the right answer once and three different names', () => {
  for (const view of [viewOf(person()), { decor: [] }, { decor: DECOR.map((d) => ({ kind: d.id })) }])
    for (let i = 0; i < 40; i++) {
      const list = visitQuestions(view)
      assert.equal(new Set(list.map((q) => q.word.id)).size, 3)
      for (const { word, options } of list) {
        assert.equal(new Set(options.map((o) => o.en)).size, 3)
        assert.equal(options.filter((o) => o.id === word.id).length, 1)
      }
    }
})

test('only one real present a day from everybody in the family counts', () => {
  const me = person({ gifts: { [`can_${DAY}`]: 'star' } })
  const docs = [gift('ada'), gift('ada', DAY, 'star'), gift('can'), gift('me'), gift('stranger'), gift('ada', '2027-01-04', 'gold'), gift('ada', '2026-01-04'), gift('ada', '2027-02-04'), gift('ada', 'x'), {}]
  const fresh = newGifts(me, docs, ['me', 'ada', 'can'], NOW)
  assert.deepEqual(fresh, [gift('ada')])
  const after = receive(me, fresh)
  assert.equal(heartsOf(after), 2)
  assert.equal(coinsOf(after) - coinsOf(me), GIFT_COINS)
  assert.deepEqual(newGifts(after, docs, ['me', 'ada', 'can'], NOW), [])
})

test('a visit pays once a day, and two devices merge in any order', () => {
  const me = person()
  const a = visited(me, 'ada', DAY, 5)
  assert.equal(coinsOf(a) - coinsOf(me), VISIT_COINS)
  assert.equal(visited(a, 'ada', DAY, 9), a)
  assert.equal(visited(me, 'me', DAY), me)
  assert.ok(wentTo(a, 'ada', DAY) && !wentTo(a, 'ada', '2027-01-06'))
  const b = receive(visited(me, 'ada', DAY, 7), [gift('ada')])
  assert.deepEqual(mergeProgress(a, b).village, mergeProgress(b, a).village)
  assert.equal(coinsOf(mergeProgress(a, b)) - coinsOf(me), VISIT_COINS + GIFT_COINS)
})
