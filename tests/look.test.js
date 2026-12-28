import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { changeLook, isLook, LOOK, LOOK_TABS, lookOf, randomLook, readLook, writeLook } from '../src/lib/look.js'
import { mergeProgress, newProgress, publicFields } from '../src/lib/progress.js'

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

test('the character stays when an animal becomes the picture, and only the picture is public', () => {
  const look = randomLook()
  const base = newProgress({ id: 'x', name: 'M', avatar: look, color: '#fff', level: 'beginner', topics: [] }, 1)
  assert.equal(lookOf(base), look)
  const animal = { ...base, avatar: '🦊', look, settingsAt: 5 }
  assert.equal(lookOf(animal), look)
  assert.equal(lookOf({ avatar: '🦊' }), null)
  assert.equal(mergeProgress(base, animal).look, look)
  assert.equal(mergeProgress(animal, base).look, look)
  assert.equal('look' in publicFields(animal), false)
  for (const v of Object.values(mergeProgress(base, { ...base }))) assert.notEqual(v, undefined)
})
