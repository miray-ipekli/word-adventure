import assert from 'node:assert/strict'
import test from 'node:test'
import { buyDecor, decorKind, standing, stored } from '../src/lib/decor.js'
import { coinsOf, mergeVillage, startVillage } from '../src/lib/village.js'
import { canPlace, freeSpot } from '../src/island/placing.js'
import { CASTLE, HOME, LANDS, PLOTS, visitSpot } from '../src/island/terrain.js'
import { clearWild, firstWild, foundBelow, growWild, WILD, WILD_EACH, WILD_HOURS, WILD_MAX, wildKind, wildOf } from '../src/island/wild.js'

const H = WILD_HOURS * 3600e3
const T = 60000 * H
const start = (coins = 0, id = 'me') => ({ ...startVillage({ id, xpLog: {}, islands: {}, cards: {}, topics: [] }, 1), xpLog: { d: { total: coins * 5, days: {} } } })
const clearAll = (p) => wildOf(p).reduce((q, w) => clearWild(q, w.id, T), p)

test('a new island is wild, and clearing the first land is worth several lessons', () => {
  assert.equal(wildOf(start()).length, 0)
  const list = wildOf(growWild(start(), T))
  const cost = list.reduce((sum, w) => sum + wildKind(w.kind).price, 0)
  assert.ok(list.length >= 25 && list.length <= 40, `${list.length}`)
  assert.ok(cost >= 90 && cost <= 170, `${cost}`)
  for (const { id } of WILD) assert.ok(firstWild().some((w) => w.kind === id), id)
  assert.equal(new Set(firstWild().map((w) => w.id)).size, firstWild().length)
})

test('nothing wild stands in front of a door, and it keeps decorations away until it is cleared', () => {
  for (const w of firstWild()) for (const p of [HOME, CASTLE, ...PLOTS]) assert.ok(Math.hypot(visitSpot(p).resident.x - w.x, visitSpot(p).resident.z - w.z) > w.r)
  const p = growWild(start(50), T)
  const w = wildOf(p)[0]
  assert.equal(canPlace('flowers', w.x, w.z, { open: ['first'], others: wildOf(p) }), false)
  const q = clearWild(p, w.id, T)
  assert.equal(canPlace('flowers', w.x, w.z, { open: ['first'], others: wildOf(q) }), true)
})

test('clearing costs coins once and is refused without them', () => {
  const p = growWild(start(3), T)
  const cheap = wildOf(p).find((w) => w.kind === 'weeds' && !foundBelow(p, w))
  const dear = wildOf(p).find((w) => w.kind === 'log')
  assert.equal(clearWild(p, dear.id, T), p)
  const q = clearWild(p, cheap.id, T)
  assert.equal(coinsOf(q), 1)
  assert.equal(clearWild(q, cheap.id, T), q)
  assert.equal(growWild(q, T), q, 'nothing comes back at once')
})

test('what lies below is a few coins or a small decoration, and clearing still costs more than it brings', () => {
  let [paid, found, decor, n] = [0, 0, 0, 0]
  for (let i = 0; i < 40; i++) {
    const p = growWild(start(2000, `id${i}`), T)
    for (const w of wildOf(p)) {
      const below = foundBelow(p, w)
      n += 1
      paid += wildKind(w.kind).price
      if (below?.coins) found += below.coins
      if (below?.decor) (decor += 1), assert.ok(decorKind(below.decor).price <= 10)
    }
  }
  assert.ok(found > 0 && decor > 0 && found < paid * 0.6, `${paid} ${found}`)
  assert.ok(decor / n < 0.1)
  const p = growWild(start(2000), T)
  const all = clearAll(p)
  assert.equal(wildOf(all).length, 0)
  assert.equal(coinsOf(p) - coinsOf(all), wildOf(p).reduce((sum, w) => sum + wildKind(w.kind).price - (foundBelow(p, w)?.coins ?? 0), 0))
  assert.equal(stored(all).length, wildOf(p).filter((w) => foundBelow(p, w)?.decor).length)
})

test('on a cleared island two come up every 8 hours, never more than the limit', () => {
  const p = growWild(start(2000), T)
  assert.equal(wildOf(growWild(p, T + 5 * H)).length, wildOf(p).length, 'not while the island is still wild')
  const clean = clearAll(p)
  assert.equal(growWild(clean, T + H - 1), clean)
  const later = growWild(clean, T + H)
  assert.equal(wildOf(later).length, WILD_EACH)
  assert.equal(wildOf(growWild(later, T + 2 * H)).length, 2 * WILD_EACH)
  const away = growWild(clean, T + 90 * H)
  assert.equal(wildOf(away).length, WILD_MAX)
  assert.equal(wildOf(growWild(away, T + 95 * H)).length, WILD_MAX)
  assert.deepEqual(Object.keys(clearAll(away).village.wild.grown), [], 'only the ids of cleared ones stay')
})

test('an island from before keeps its decorations clear', () => {
  let p = start(2000)
  const others = []
  for (let i = 0; i < 25; i++) {
    const at = freeSpot('bench', 0, 3, { open: ['first'], others })
    others.push({ kind: 'bench', ...at })
    p = buyDecor(p, `d${i}`, 'bench', { ...at, turn: 0 }, 5)
  }
  const q = growWild(p, T)
  assert.equal(coinsOf(q), coinsOf(p))
  assert.equal(standing(q).length, 25)
  assert.ok(wildOf(q).length > 0 && wildOf(q).length < wildOf(growWild(start(), T)).length)
  for (const w of wildOf(q)) for (const d of standing(q)) assert.ok(Math.hypot(w.x - d.x, w.z - d.z) > w.r)
  const fresh = growWild(clearAll(q), T + 9 * H)
  for (const w of wildOf(fresh)) assert.ok(canPlace('flowers', w.x, w.z, { open: LANDS.map((l) => l.id), others: standing(fresh) }))
})

test('two devices: what was cleared on either one is gone, and the same things come up on both', () => {
  const clean = clearAll(growWild(start(2000), T))
  const [a, b] = [growWild(clean, T + H), growWild(clean, T + 2 * H)]
  assert.deepEqual(wildOf(a).map((w) => [w.id, w.x]), wildOf(b).filter((w) => w.id in a.village.wild.grown).map((w) => [w.id, w.x]))
  const one = clearWild(a, wildOf(a)[0].id, T + H)
  const merged = mergeVillage(one.village, b.village)
  assert.deepEqual(merged, mergeVillage(b.village, one.village))
  assert.equal(wildOf({ ...a, village: merged }).length, 3)
  assert.equal(merged.wild.seen, b.village.wild.seen)
  assert.deepEqual(mergeVillage(a.village, clean.village).wild.cleared, clean.village.wild.cleared)
  assert.equal('wild' in mergeVillage(start().village, start().village), false)
})
