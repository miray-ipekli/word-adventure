import { test } from 'node:test'
import assert from 'node:assert/strict'
import { trackFor } from '../src/lib/music.js'

test('the music follows the screen', () => {
  assert.equal(trackFor('profiles'), 'map')
  assert.equal(trackFor('map'), 'map')
  assert.equal(trackFor('island'), 'map')
  assert.equal(trackFor('words'), 'map')
  assert.equal(trackFor('session', 'island'), 'session')
  assert.equal(trackFor('session', 'review'), 'session')
  assert.equal(trackFor('session', 'exam'), 'castle')
  assert.equal(trackFor('story'), 'session')
  assert.equal(trackFor('roleplay'), 'session')
  assert.equal(trackFor('dive'), 'session')
})

test('Speak Studio stays silent so the microphone hears the explorer', () => {
  assert.equal(trackFor('speak'), null)
})
