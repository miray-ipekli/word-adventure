import assert from 'node:assert/strict'
import test from 'node:test'
import { buyDecor, DECOR, DECOR_GROUPS, DECOR_MAX, decorOf, moveDecor, onSale, standing, storeDecor, stored } from '../src/lib/decor.js'
import { coinsOf, mergeVillage, startVillage } from '../src/lib/village.js'
import { WINTER_LAST_DAY } from '../src/winter/season.js'
import { canPlace, freeSpot, inTheWay } from '../src/island/placing.js'
import { CASTLE, HOME, LANDS, PLOTS, plotById, visitSpot } from '../src/island/terrain.js'

const rich = (coins) => ({ ...startVillage({ xpLog: {}, islands: {}, cards: {}, topics: [] }, 1), xpLog: { d: { total: coins * 5, days: {} } } })
const spot = { x: 1.234, z: 5.678, turn: 0 }
const ALL = LANDS.map((l) => l.id)

test('every decoration has a group, a price between 5 and 250, and both names', () => {
  assert.equal(new Set(DECOR.map((d) => d.id)).size, DECOR.length)
  for (const d of DECOR) {
    assert.ok(DECOR_GROUPS.some((g) => g.id === d.group), d.id)
    assert.ok(d.price >= 5 && d.price <= 250, d.id)
    assert.ok(d.en && d.tr && d.r > 0, d.id)
  }
})

test('winter things are only sold in winter, and stay when they were bought', () => {
  const { year, month, day } = WINTER_LAST_DAY
  const [winter, spring] = [Date.UTC(year, month - 1, day - 1), Date.UTC(year, month, day + 5)]
  const p = buyDecor(rich(100), 'a', 'snowman', spot, winter)
  assert.equal(standing(p).length, 1)
  assert.equal(buyDecor(p, 'b', 'igloo', spot, spring), p)
  assert.equal(standing(moveDecor(p, 'a', { x: 3, z: 4, turn: 0 }, spring)).length, 1)
  assert.deepEqual([...new Set(DECOR.filter((d) => !onSale(d, spring)).map((d) => d.group))], ['winter'])
})

test('buying costs coins once; moving and storing are free and lose nothing', () => {
  let p = buyDecor(rich(20), 'a', 'bench', spot, 10)
  assert.equal(coinsOf(p), 5)
  assert.deepEqual(p.village.decor.a, { kind: 'bench', price: 15, at: 10, x: 1.23, z: 5.68, turn: 0, out: true, moved: 10 })
  assert.equal(buyDecor(p, 'b', 'lamp', spot), p, 'too dear')
  assert.equal(buyDecor(p, 'a', 'flowers', spot), p, 'the same purchase twice')
  p = moveDecor(p, 'a', { x: 3, z: 4, turn: 1 }, 20)
  p = storeDecor(p, 'a', 30)
  assert.deepEqual([standing(p).length, stored(p).length, coinsOf(p)], [0, 1, 5])
  p = moveDecor(p, 'a', spot, 40)
  assert.deepEqual([standing(p).length, stored(p).length, coinsOf(p)], [1, 0, 5])
})

test('there is a limit to what stands on the island', () => {
  let p = rich(5000)
  for (let i = 0; i < DECOR_MAX + 3; i++) p = buyDecor(p, `d${i}`, 'flowers', spot, i)
  assert.equal(standing(p).length, DECOR_MAX)
  assert.equal(standing(buyDecor(storeDecor(p, 'd0'), 'new', 'flowers', spot)).length, DECOR_MAX)
})

test('two devices: everything bought stays and the latest move wins', () => {
  const start = buyDecor(rich(100), 'a', 'bench', spot, 10)
  const one = moveDecor(buyDecor(start, 'b', 'flowers', spot, 11), 'a', { x: 5, z: 5, turn: 0 }, 20)
  const two = storeDecor(buyDecor(start, 'c', 'lamp', spot, 12), 'a', 30)
  const merged = mergeVillage(one.village, two.village)
  assert.deepEqual(merged, mergeVillage(two.village, one.village))
  assert.deepEqual(Object.keys(merged.decor).sort(), ['a', 'b', 'c'])
  assert.equal(merged.decor.a.out, false)
  assert.equal(coinsOf({ ...start, village: merged }), 100 - 15 - 5 - 20)
  // an explorer from before the shop
  assert.equal('decor' in mergeVillage(rich(1).village, rich(1).village), false)
})

test('an unknown decoration from a newer version is kept but not shown', () => {
  const p = rich(10)
  p.village = { ...p.village, decor: { z: { kind: 'submarine', price: 3, at: 1, x: 0, z: 0, turn: 0, out: true, moved: 1 } } }
  assert.equal(decorOf(p).length, 0)
  assert.equal(coinsOf(p), 7)
})

test('nothing stands on a path, at a building, in the sea or in the mist', () => {
  const around = { open: ALL }
  for (const p of [HOME, CASTLE, ...PLOTS]) {
    assert.equal(canPlace('flowers', p.x, p.z, around), false, p.id)
    const door = visitSpot(p).resident
    assert.equal(canPlace('fountain', door.x, door.z, around), false, `${p.id} door`)
  }
  assert.equal(canPlace('flowers', 0, 0, around), false)
  assert.equal(canPlace('bench', 0, 14, around), false)
  assert.equal(canPlace('boat', 0, 14, around), true)
  assert.equal(canPlace('boat', 2, 4, around), false)
  const east = freeSpot('tree', LANDS[0].x, LANDS[0].z, around)
  assert.ok(Math.hypot(east.x - LANDS[0].x, east.z - LANDS[0].z) < 6)
  assert.equal(canPlace('tree', east.x, east.z, { open: ['first'] }), false)
})

test('even the biggest things find room on the first land, and keep apart', () => {
  const others = []
  for (const kind of ['ferris', 'carousel', 'treehouse', 'fountain', 'gazebo', 'swing', 'taxi', 'balloon', 'boat', 'umbrella', 'bench', 'tree', 'lamp']) {
    const at = freeSpot(kind, 0, 3, { open: ['first'], others })
    assert.ok(at, kind)
    assert.equal(canPlace(kind, at.x, at.z, { open: ['first'], others }), true)
    others.push({ kind, ...at })
    assert.equal(canPlace(kind, at.x, at.z, { open: ['first'], others }), false)
  }
})

test('nothing blocks the view of a lesson', () => {
  const plot = plotById('p5')
  const { camera } = visitSpot(plot)
  assert.equal(inTheWay({ kind: 'tree', x: (plot.x + camera.x) / 2, z: (plot.z + camera.z) / 2 }, plot, null), true)
  assert.equal(inTheWay({ kind: 'tree', x: plot.x, z: plot.z - 2 }, plot, null), false)
  assert.equal(inTheWay({ kind: 'boat', x: 0, z: 14 }, null, 'falling'), true)
})
