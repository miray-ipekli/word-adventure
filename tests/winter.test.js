import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isWinter, WINTER_LAST_DAY, WINTER_ON } from '../src/winter/season.js'

test('the New Year map shows until the end of its last day, then goes away by itself', () => {
  const { year, month, day } = WINTER_LAST_DAY
  assert.equal(isWinter(new Date(year, month - 1, day, 23, 59)), WINTER_ON)
  assert.equal(isWinter(new Date(year, month - 1, day + 1, 0, 1)), false)
  assert.equal(isWinter(new Date(year + 1, 0, 1)), false)
})
