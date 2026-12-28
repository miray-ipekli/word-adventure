import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { REGIONS } from '../src/lib/village.js'
import { ARCH, heightAt, HOME, isFree, LANDS, PLATEAU, PLOTS, nature, scatter, shore, WRECK } from '../src/island/terrain.js'

test('every building plot is flat, on the grass, and apart from the others', () => {
  const all = [HOME, ...PLOTS]
  for (const p of all) {
    for (let a = 0; a < 6.28; a += 0.5) assert.equal(heightAt(p.x + Math.cos(a) * 1.4, p.z + Math.sin(a) * 1.4), PLATEAU, p.id)
    for (const q of all) if (q !== p) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > 3.2, `${p.id} ${q.id}`)
  }
})

test('the ground goes under the sea outside the coast', () => {
  for (const [x, z] of [[14, 9], [-14, 9], [9, -13], [-9, -13], [23.8, -4], [-23.8, -4], [0, -26]]) assert.ok(heightAt(x, z) < -0.7, `${x} ${z}`)
  for (let a = 0; a < 6.28; a += 0.1) {
    let r = 0
    while (shore(Math.cos(a) * r, Math.sin(a) * r) > 0) r += 0.05
    assert.ok(heightAt(Math.cos(a) * r, Math.sin(a) * r) < 0, `angle ${a}`)
  }
})

test('the game and the ground agree on the plots, and every path to another land is dry', () => {
  assert.deepEqual(PLOTS.map((p) => p.id), REGIONS.flatMap((r) => r.plots))
  assert.deepEqual(LANDS.map((l) => l.id), REGIONS.slice(1).map((r) => r.id))
  for (const l of LANDS) for (let t = 0; t <= 1; t += 0.05) assert.equal(heightAt(l.from[0] + (l.x - l.from[0]) * t, l.from[1] + (l.z - l.from[1]) * t), PLATEAU, l.id)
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

test('the wreck lies at the water, the arch in the sea, and nothing grows through the ship', () => {
  assert.ok(Math.abs(shore(WRECK.x, WRECK.z)) < 1.6)
  assert.ok(shore(ARCH.x, ARCH.z) < -3)
  for (const list of Object.values(nature())) for (const it of list) assert.ok(Math.hypot(it.x - WRECK.x, it.z - WRECK.z) > 1.5)
})

test('the model files stay small enough for a phone', () => {
  const size = ['island.glb', 'people.glb', 'own.glb', 'sky.hdr'].reduce((n, f) => n + fs.statSync(`public/models/${f}`).size, 0)
  assert.ok(size < 4_200_000, `${size} bytes`)
})
