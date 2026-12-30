import { test } from 'node:test'
import assert from 'node:assert/strict'
import { arrange, ROUND } from '../src/island/signs.js'

const sign = (x, y, more) => ({ x, y, width: 130, wide: false, wish: 0, far: 30, ...more })
const apart = (list) => list.every((a, i) => list.slice(i + 1).every((b) => Math.hypot(a.x + a.dx - b.x - b.dx, a.y + a.dy - b.y - b.dy) >= ROUND))

test('round signs make way for each other and stay near their place', () => {
  // the signs of a real island on a phone
  const at = [[115, 256], [212, 258], [299, 274], [79, 299], [92, 335], [113, 358], [170, 382], [285, 342], [82, 423], [128, 461], [245, 465], [267, 227], [262, 172]]
  const list = arrange(at.map(([x, y]) => sign(x, y)), 390)
  assert.ok(apart(list))
  for (const a of list) assert.ok(Math.hypot(a.dx, a.dy) < 30, `${a.x}/${a.y} moved ${Math.hypot(a.dx, a.dy)}`)
  assert.ok(list.every((a) => !a.wide))
})

test('two signs on the same spot part, and one alone does not move', () => {
  assert.ok(apart(arrange([sign(50, 50), sign(50, 50)])))
  const [a] = arrange([sign(50, 50)])
  assert.deepEqual([a.dx, a.dy], [0, 0])
})

test('a name shows when there is room for it, the open one always', () => {
  const [a, b, c] = arrange([sign(100, 100, { wish: 1, far: 10 }), sign(170, 100, { wish: 1, far: 12 }), sign(100, 300, { wish: 1 })], 390)
  assert.deepEqual([a.wide, b.wide, c.wide], [false, false, true])
  const [d, e] = arrange([sign(100, 100, { wish: 2 }), sign(150, 110)], 390)
  assert.ok(d.wide && !e.wide)
  assert.ok(Math.abs(d.dy - e.dy - 10) >= ROUND)
  assert.equal(arrange([sign(30, 100, { wish: 1 })], 390)[0].wide, false)
})
