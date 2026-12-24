import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ALL_ITEMS } from '../src/data/topics.js'
import { pictureOf } from '../src/data/pictures.js'
import { confusable } from '../src/lib/games.js'
import { canPlayMemory, deal, roundBonus, ROUNDS, roundSizes, starsFor } from '../src/lib/memory.js'

const words = ALL_ITEMS.filter((w) => w.kind === 'word')

test('a board has every word once as a picture and once as a word, and no pair can be mixed up', () => {
  for (let i = 0; i < 300; i++) {
    const { cards, pairs, ids } = deal(words, 8)
    assert.equal(pairs, 8)
    assert.equal(new Set(cards.map((c) => c.key)).size, 16)
    const board = ids.map((id) => cards.filter((c) => c.word.id === id))
    for (const pair of board) assert.deepEqual(pair.map((c) => c.side).sort(), ['en', 'pic'])
    const on = board.map(([c]) => c.word)
    assert.equal(new Set(on.map(pictureOf)).size, 8)
    for (const a of on) for (const b of on) if (a !== b) assert.equal(confusable(a, b), false)
  }
})

test('later rounds bring new words first', () => {
  const pool = words.filter((w) => w.topic === 'animals' && w.level === 'beginner')
  const first = deal(pool, 4)
  const second = deal(pool, 6, first.ids)
  assert.ok(second.ids.every((id) => !first.ids.includes(id)))
})

test('own words without a picture are left out, and few words mean fewer rounds', () => {
  const pool = words.filter((w) => w.topic === 'animals' && w.level === 'beginner')
  const own = { id: 'c1', topic: 'custom', kind: 'word', en: 'gizmo', tr: 'zımbırtı' }
  assert.equal(canPlayMemory([...pool.slice(0, 3), own]), false)
  assert.equal(canPlayMemory(pool.slice(0, 4)), true)
  assert.ok(!deal([own, ...pool], 8).ids.includes('c1'))
  assert.deepEqual(roundSizes(pool), ROUNDS)
  assert.deepEqual(roundSizes(pool.slice(0, 7)), [4, 6, 7])
  assert.deepEqual(roundSizes(pool.slice(0, 4)), [4])
})

test('fewer moves give more stars and points, never less than none', () => {
  assert.deepEqual([4, 7, 8, 10, 11, 40].map((m) => starsFor(4, m)), [3, 3, 2, 2, 1, 1])
  assert.ok(roundBonus(8, 8) > roundBonus(8, 12))
  assert.equal(roundBonus(4, 99), 0)
})
