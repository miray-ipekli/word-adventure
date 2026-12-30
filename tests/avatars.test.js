import { test } from 'node:test'
import assert from 'node:assert/strict'
import { AVATAR_COLORS, avatarBackground, STRIPES } from '../src/lib/storage.js'

test('avatar backgrounds fit the 9 characters the database allows, stripes included', () => {
  for (const c of AVATAR_COLORS) assert.ok(c.length <= 9, c)
  assert.equal(new Set(AVATAR_COLORS).size, AVATAR_COLORS.length)
  assert.ok(AVATAR_COLORS.includes(STRIPES))
})

test('the stripes background is yellow and navy; plain colors stay as they are', () => {
  const bg = avatarBackground(STRIPES)
  assert.match(bg, /repeating-linear-gradient\(90deg/)
  assert.match(bg, /#FFED00/)
  assert.match(bg, /#13235B/)
  assert.equal(avatarBackground('#FF9F68'), '#FF9F68')
})
