import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { changeLook, isLook, linesOf, LOOK, LOOK_TABS, lookOf, randomLook, readLook, writeLook } from '../src/lib/look.js'
import { missingParts } from '../src/lib/wardrobe.js'
import { newProgress, publicFields } from '../src/lib/progress.js'

test('a look survives saving, and always fits the 16 characters of the database', () => {
  for (let i = 0; i < 300; i++) {
    const text = randomLook()
    assert.ok(isLook(text) && text.length <= 16, text)
    assert.equal(writeLook(readLook(text)), text)
  }
})

test('one change leaves the rest alone, and unknown choices do not break anything', () => {
  const text = changeLook('@0123456701230'.slice(0, 14), 'hat', 2)
  assert.equal(readLook(text).hat, 2)
  assert.equal(readLook(changeLook(text, 'hat', 0)).skin, readLook(text).skin)
  for (const odd of ['@zzzzzzzzzzzzz', '@1', '@', undefined, '🦊']) for (const line of LOOK) assert.ok(readLook(odd)[line.id] < (line.colors ?? line.parts).length)
  assert.equal(isLook('🦊'), false)
  assert.equal(isLook(undefined), false)
})

test('every part has a name, a tab, and a model in the file', () => {
  const file = readFileSync('public/models/hero.glb')
  const names = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12))).nodes.map((n) => n.name)
  for (const line of LOOK) {
    assert.ok(LOOK_TABS.some((x) => x.id === line.tab))
    assert.ok((line.colors ?? line.parts).length <= 36)
    if (!line.parts) continue
    assert.equal(line.names.length, line.parts.length)
    for (const part of line.parts) assert.ok(part === null || names.includes(part), part)
  }
})

test('a character saved before moods and shoes keeps its looks', () => {
  const old = readLook('@2214221316240')
  assert.deepEqual([old.skin, old.hat, old.back, old.mood, old.shoes], [2, 2, 0, 0, 0])
})

test('every line is shown in exactly one tab', () => {
  assert.deepEqual(LOOK_TABS.flatMap((x) => linesOf(x.id)).map((l) => l.id).sort(), LOOK.map((l) => l.id).sort())
  for (const tab of LOOK_TABS) for (const line of linesOf(tab.id)) assert.equal(line.tab, tab.id)
})

test('whoever had an animal or a photo gets a character: the own one, or always the same ready-made one', () => {
  const look = randomLook()
  const base = newProgress({ id: 'x', name: 'M', avatar: look, color: '#fff', level: 'beginner', topics: [] }, 1)
  assert.equal(lookOf(base), look)
  assert.equal(lookOf({ ...base, avatar: '🦊', look }), look)
  assert.equal(publicFields({ ...base, avatar: '🦊', look }).avatar, look, 'the family sees the character too')
  const seen = new Set()
  for (let i = 0; i < 200; i++) {
    const ready = lookOf({ id: 'id' + i, avatar: 'mf:mina' })
    assert.equal(ready, lookOf({ id: 'id' + i, avatar: '🦊' }))
    assert.equal(ready.length, 1 + LOOK.length)
    assert.equal(writeLook(readLook(ready)), ready)
    assert.deepEqual(missingParts({}, ready), [], ready)
    seen.add(ready)
  }
  assert.ok(seen.size > 6)
  assert.ok(isLook(lookOf({})))
})
