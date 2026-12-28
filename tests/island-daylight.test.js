import assert from 'node:assert/strict'
import test from 'node:test'
import { hourOf, lightAt, NOON, now, setHour, uniforms } from '../src/island/daylight.js'

test('noon looks as the island always did, and the day has no lamps', () => {
  const noon = lightAt(NOON)
  assert.deepEqual([noon.power, noon.fill, noon.photo, noon.lamp, noon.stars], [2.5, 1.1, 1, 0, 0])
  assert.ok(Math.abs(noon.dir.y - 32 / Math.hypot(18, 32, 16)) < 1e-9)
  for (let h = 9; h <= 16; h++) assert.equal(lightAt(h).lamp, 0)
})

test('the lamps and stars come out at night, and it never gets too dark to see', () => {
  for (const h of [0, 3, 22, 23.9]) assert.deepEqual([lightAt(h).lamp, lightAt(h).stars], [1, 1])
  for (let h = 0; h < 24; h += 0.25) {
    const l = lightAt(h)
    assert.ok(l.power >= 1 && l.fill >= 0.8, `${h}`)
    assert.ok(l.dir.y > 0.3, `the light stays above the sea at ${h}`)
  }
})

test('the light changes slowly, also over midnight', () => {
  const step = 1 / 12
  for (let h = 0; h < 24; h += step) {
    const [a, b] = [lightAt(h), lightAt((h + step) % 24)]
    assert.ok(Math.abs(a.power - b.power) < 0.15 && a.dir.distanceTo(b.dir) < 0.12 && a.air.distanceTo(b.air) < 0.12, `${h}`)
  }
})

test('the shaders read the light that was set', () => {
  setHour(23)
  assert.equal(uniforms.uSun.value, now.dir)
  assert.equal(uniforms.uLamp.value, 1)
  setHour(NOON)
  assert.equal(uniforms.uLamp.value, 0)
  assert.equal(hourOf(new Date(2027, 0, 1, 18, 30)), 18.5)
})
