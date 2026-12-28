import { test } from 'node:test'
import assert from 'node:assert/strict'
import { AVATARS, AVATAR_COLORS, AVATAR_GROUPS, avatarBackground, avatarGroupOf, CANARY, STRIPES } from '../src/lib/storage.js'
import { randomLook } from '../src/lib/look.js'
import { isManifestAvatar, manifestMember, MANIFEST_MEMBERS } from '../src/data/manifest.js'

test('every avatar fits the 16 characters the database rules allow, and none repeats', () => {
  for (const a of AVATARS) assert.ok(a.length <= 16, a)
  assert.equal(new Set(AVATARS).size, AVATARS.length)
})

test('all six Manifest members can be picked as avatars', () => {
  assert.equal(MANIFEST_MEMBERS.length, 6)
  for (const m of MANIFEST_MEMBERS) {
    assert.ok(AVATARS.includes(m.id))
    assert.ok(isManifestAvatar(m.id))
    assert.equal(manifestMember(m.id), m)
  }
})

test('emoji avatars saved before are not mistaken for Manifest ones', () => {
  assert.equal(isManifestAvatar('🦊'), false)
  assert.equal(manifestMember('🦊'), null)
  assert.equal(isManifestAvatar(undefined), false)
})

test('avatars are grouped into the own character, Animals and Manifest, each avatar in exactly one group', () => {
  assert.deepEqual(
    AVATAR_GROUPS.map((g) => g.id),
    ['me', 'animals', 'manifest'],
  )
  const all = AVATAR_GROUPS.flatMap((g) => g.avatars)
  assert.equal(new Set(all).size, all.length)
  assert.equal(avatarGroupOf('🦊'), 'animals')
  assert.equal(avatarGroupOf('mf:mina'), 'manifest')
  assert.equal(avatarGroupOf(randomLook()), 'me')
  // an avatar from an older version opens the animals
  assert.equal(avatarGroupOf('🤖'), 'animals')
})

test('the drawn canary is an animal avatar that fits the database rules', () => {
  assert.equal(avatarGroupOf(CANARY), 'animals')
  assert.ok(CANARY.length <= 16)
  assert.equal(isManifestAvatar(CANARY), false)
})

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
