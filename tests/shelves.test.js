import assert from 'node:assert/strict'
import test from 'node:test'
import { buyDecor, DECOR, DECOR_GROUPS, fullShelves, givePrizes, moveDecor, onSale, PRIZES, shelf, standing, stored, storeDecor } from '../src/lib/decor.js'
import { canPlace, freeSpot } from '../src/island/placing.js'
import { pathDistance, PLOTS, shore } from '../src/island/terrain.js'
import { trainWay } from '../src/island/train.js'
import { coinsOf, mergeVillage, startVillage } from '../src/lib/village.js'

const JAN = Date.UTC(2027, 0, 5)
const rich = () => ({ ...startVillage({ xpLog: {}, islands: {}, cards: {}, topics: [] }, 1), xpLog: { d: { total: 15000, days: {} } } })
const spot = { x: 1, z: 5, turn: 0 }
const collect = (p, group, skip, from = JAN) => DECOR.filter((d) => d.group === group && d.id !== skip).reduce((q, d, i) => buyDecor(q, `${d.id}${from}`, d.id, spot, from + i), p)

test('every shelf has one prize, which is never sold', () => {
  assert.deepEqual(PRIZES.map((p) => p.set).sort(), DECOR_GROUPS.map((g) => g.id).sort())
  for (const p of PRIZES) {
    assert.equal(onSale(p) || false, false, p.id)
    assert.ok(p.en && p.tr && freeSpot(p.id, 0, 3, { open: ['first'], others: [] }), p.id)
  }
})

test('the prize comes with the last piece, once and for free', () => {
  for (const { id } of DECOR_GROUPS) {
    let p = collect(rich(), id, DECOR.find((d) => d.group === id).id)
    assert.equal(shelf(p, id).have.size, shelf(p, id).all - 1)
    assert.equal(givePrizes(p), p, id)
    p = collect(p, id, null, JAN + 100)
    assert.deepEqual(fullShelves(p), [id])
    const won = givePrizes(p)
    assert.equal(coinsOf(won), coinsOf(p))
    assert.deepEqual(stored(won).map((d) => d.kind), [PRIZES.find((x) => x.set === id).id])
    assert.equal(givePrizes(won), won)
    assert.equal(shelf(won, id).won, true)
  }
})

test('found things and things in the storage count, two of the same count once', () => {
  let p = collect(rich(), 'animals', 'dog')
  p = buyDecor(p, 'cat2', 'cat', spot, JAN + 50)
  assert.equal(shelf(p, 'animals').have.size, 3)
  p = storeDecor(p, 'cat2', JAN + 60)
  p.village = { ...p.village, decor: { ...p.village.decor, 'wild-1': { kind: 'dog', price: 0, at: JAN + 70, x: 0, z: 0, turn: 0, out: false, moved: JAN + 70 } } }
  assert.deepEqual(fullShelves(p), ['animals'])
  assert.deepEqual(fullShelves({ xpLog: {} }), [])
})

test('two devices: a prize that stands on one of them is not put away by the other', () => {
  const p = collect(rich(), 'street')
  const one = moveDecor(givePrizes(p), 'set-street', spot, JAN + 1000)
  const two = givePrizes(p)
  for (const v of [mergeVillage(one.village, two.village), mergeVillage(two.village, one.village)]) assert.ok(standing({ ...p, village: v }).some((d) => d.kind === 'train'))
})

test('the train stays on the paths, away from buildings, the well and decorations', () => {
  const way = trainWay()
  way.forEach(([x, z], i) => {
    const [nx, nz] = way[(i + 1) % way.length]
    assert.ok(Math.hypot(nx - x, nz - z) < 1.6, `gap at ${i}`)
    for (let k = 0; k < 1; k += 0.25) {
      const [px, pz] = [x + (nx - x) * k, z + (nz - z) * k]
      assert.ok(shore(px, pz) > 2.2, 'on the grass')
      assert.ok(Math.hypot(px, pz) > 0.5, 'not through the well')
      assert.ok(PLOTS.every((p) => Math.hypot(px - p.x, pz - p.z) > 0.85), 'not into a building')
      assert.ok(pathDistance(px, pz) < 0.72, `${px.toFixed(2)},${pz.toFixed(2)} is on a path`)
      for (const kind of ['flowers', 'lamp']) assert.equal(canPlace(kind, px, pz, { open: ['first'] }), false, `${kind} at ${px.toFixed(2)},${pz.toFixed(2)}`)
    }
  })
})
