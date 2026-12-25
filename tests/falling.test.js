import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ALL_ITEMS } from '../src/data/topics.js'
import { CHOICES, fallSeconds, PER_SPEED, speedOf } from '../src/lib/falling.js'
import { nextRound } from '../src/lib/games.js'

test('crates get faster step by step, but always leave time to read', () => {
  assert.equal(speedOf(0), 1)
  assert.equal(speedOf(PER_SPEED - 1), 1)
  assert.equal(speedOf(PER_SPEED), 2)
  for (let n = 1; n < 200; n++) assert.ok(fallSeconds(n) <= fallSeconds(n - 1))
  assert.ok(fallSeconds(1000) >= 3.5)
})

test('a crate has an English word and three different meanings', () => {
  const words = ALL_ITEMS.filter((w) => w.kind === 'word' && w.level === 'intermediate')
  for (let i = 0; i < 200; i++) {
    const { word, options, from } = nextRound(words, { bothWays: false, count: CHOICES })
    assert.equal(from, 'en')
    assert.equal(new Set(options.map((o) => o.tr)).size, 3)
    assert.equal(options.filter((o) => o.id === word.id).length, 1)
  }
})
