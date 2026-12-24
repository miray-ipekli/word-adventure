import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readdirSync } from 'node:fs'
import { ALL_ITEMS } from '../src/data/topics.js'
import { pictureFile, pictureOf } from '../src/data/pictures.js'
import { albumCount, albumPages, tierOf, toNextTier } from '../src/lib/album.js'

test('every word has a picture and its drawing is in public/words, with nothing left over', () => {
  const need = new Set()
  for (const w of ALL_ITEMS) {
    const emoji = pictureOf(w)
    assert.ok(emoji, `${w.topic}/${w.en} has no picture in src/data/pictures.js`)
    const file = `${pictureFile(emoji)}.webp`
    assert.ok(existsSync(`public/words/${file}`), `${w.en} ${emoji}: public/words/${file} is missing`)
    need.add(file)
  }
  assert.deepEqual(readdirSync('public/words').filter((f) => f.endsWith('.webp') && !need.has(f)), [])
  assert.equal(pictureOf({ topic: 'custom', en: 'brainstorm' }), null)
})

test('cards go bronze, silver, gold with the learning steps', () => {
  assert.equal(tierOf(undefined), null)
  assert.deepEqual([1, 4, 5, 6].map((box) => tierOf({ box })), ['bronze', 'bronze', 'silver', 'gold'])
  assert.deepEqual([1, 4, 5, 6].map((box) => toNextTier({ box })), [4, 1, 1, 0])
})

test('the album has a page per own island, plus old pages that already have cards', () => {
  const old = ALL_ITEMS.find((w) => w.topic === 'food' && w.level === 'beginner')
  const gold = ALL_ITEMS.find((w) => w.topic === 'animals' && w.level === 'intermediate')
  const profile = { level: 'intermediate', topics: ['animals', 'music'], cards: { [old.id]: { box: 2 }, [gold.id]: { box: 6 }, gone: { box: 6 } } }
  const pages = albumPages(profile)
  assert.deepEqual(pages.map((p) => p.key), ['animals.intermediate', 'music.intermediate', 'food.beginner'])
  const shown = pages[1].words.map((x) => x.word)
  assert.ok(shown.some((w) => w.extra) && !shown.some((w) => w.easy), 'music: new words in, retired easy words out')
  const easy = ALL_ITEMS.find((w) => w.easy && w.topic === 'music' && w.level === 'intermediate')
  const met = albumPages({ ...profile, cards: { [easy.id]: { box: 2 } } })
  assert.ok(met.some((p) => p.words.some((x) => x.word.id === easy.id)), 'a retired word that was already found keeps its card')
  assert.deepEqual(albumCount(pages), { found: 2, gold: 1, total: pages.reduce((n, p) => n + p.words.length, 0) })
})
