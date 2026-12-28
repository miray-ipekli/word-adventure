import assert from 'node:assert/strict'
import test from 'node:test'
import { CASTLE, heightAt, HOME, PLATEAU, PLOTS, scatter, visitSpot } from '../src/island/terrain.js'

test('the castle has room of its own, and the guard and Pip stand on the grass in front of it', () => {
  for (const p of [HOME, ...PLOTS]) assert.ok(Math.hypot(p.x - CASTLE.x, p.z - CASTLE.z) > 2.6, p.id)
  const { resident, pip } = visitSpot(CASTLE)
  for (const s of [resident, pip]) assert.equal(heightAt(s.x, s.z), PLATEAU)
  const trees = [...scatter().tree_single_A, ...scatter().tree_single_B]
  for (const t of trees) assert.ok(Math.hypot(t.x - pip.x, t.z - pip.z) > 0.6 && Math.hypot(t.x - resident.x, t.z - resident.z) > 0.6)
})

test('a won flag stands on the grass, clear of the people and the buildings', () => {
  for (const p of PLOTS) {
    const { flag, resident, pip } = visitSpot(p)
    assert.equal(heightAt(flag.x, flag.z), PLATEAU, p.id)
    for (const s of [resident, pip]) assert.ok(Math.hypot(flag.x - s.x, flag.z - s.z) > 0.7, p.id)
    for (const o of [HOME, ...PLOTS, CASTLE]) assert.ok(Math.hypot(flag.x - o.x, flag.z - o.z) > 1.4, p.id)
  }
})
