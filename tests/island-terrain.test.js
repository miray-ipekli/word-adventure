import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { heightAt, HOME, isFree, PLATEAU, PLOTS, scatter, shore } from '../src/island/terrain.js'

test('every building plot is flat, on the grass, and apart from the others', () => {
  const all = [HOME, ...PLOTS]
  for (const p of all) {
    for (let a = 0; a < 6.28; a += 0.5) assert.equal(heightAt(p.x + Math.cos(a) * 1.4, p.z + Math.sin(a) * 1.4), PLATEAU, p.id)
    for (const q of all) if (q !== p) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > 3.2, `${p.id} ${q.id}`)
  }
})

test('the ground goes under the sea outside the coast', () => {
  assert.ok(heightAt(14, 0) < -1)
  for (let a = 0; a < 6.28; a += 0.1) {
    let r = 0
    while (shore(Math.cos(a) * r, Math.sin(a) * r) > 0) r += 0.05
    assert.ok(heightAt(Math.cos(a) * r, Math.sin(a) * r) < 0, `angle ${a}`)
  }
})

test('plants stay off the paths and buildings, and the island is the same every time', () => {
  const plants = scatter()
  assert.deepEqual(plants, scatter())
  for (const kind of ['tree_single_A', 'tree_single_B', 'bush', 'flower']) {
    assert.ok(plants[kind].length > 5, kind)
    for (const it of plants[kind]) assert.ok(isFree(it.x, it.z, it.r), kind)
  }
  assert.ok(plants.palm.length >= 6)
})

test('the model files stay small enough for a phone', () => {
  const size = ['island', 'people'].reduce((n, f) => n + fs.statSync(`public/models/${f}.glb`).size, 0)
  assert.ok(size < 3_500_000, `${size} bytes`)
})
