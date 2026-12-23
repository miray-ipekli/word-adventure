import { test } from 'node:test'
import assert from 'node:assert/strict'
import { comboMilestone, mascotStage, strongCount } from '../src/lib/mascot.js'

test('Pip grows with strong items: egg, chick at 3, young at 25, captain at 75', () => {
  assert.equal(mascotStage(0).id, 'egg')
  assert.equal(mascotStage(2).id, 'egg')
  assert.equal(mascotStage(3).id, 'chick')
  assert.equal(mascotStage(24).id, 'chick')
  assert.equal(mascotStage(25).id, 'young')
  assert.equal(mascotStage(75).id, 'captain')
  assert.equal(mascotStage(400).id, 'captain')
})

test('Pip says how many strong items are left until the next stage', () => {
  assert.deepEqual(mascotStage(10), { id: 'chick', index: 1, next: 'young', toNext: 15, progress: 7 / 22 })
  const top = mascotStage(80)
  assert.equal(top.next, null)
  assert.equal(top.toNext, 0)
  assert.equal(top.progress, 1)
})

test('only cards at the strong box count, so XP alone never grows Pip', () => {
  const profile = { cards: { a: { box: 5 }, b: { box: 6 }, c: { box: 4 }, d: { box: 1 } }, xpLog: { x: { total: 99999 } } }
  assert.equal(strongCount(profile), 2)
  assert.equal(strongCount({}), 0)
})

test('combo celebrations fire exactly at 3, 5 and 10 in a row', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 9, 10, 11].map(comboMilestone), [0, 0, 1, 0, 2, 0, 0, 3, 0])
})
