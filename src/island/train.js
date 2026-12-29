// The way of the little train: along the paths of the first land, around the well after every path, and
// always on the right side. No Three.js here, so it can be tested on its own.
import { plotById } from './terrain.js'

const LANE = 0.2
const RING = 0.66 // around the well
const LOOP = 0.32 // the turn in front of a building
const BEFORE = 1.4 // so far away from the building

// Against the clock, seen from above.
const STOPS = ['p4', 'p2', 'p1', 'p3', 'p5'].map(plotById)

export function trainWay() {
  const way = []
  STOPS.forEach((p, i) => {
    const far = Math.hypot(p.x, p.z)
    const u = [p.x / far, p.z / far]
    const at = (ahead, right) => way.push([u[0] * ahead - u[1] * right, u[1] * ahead + u[0] * right])
    const end = far - BEFORE
    at(0.95, LANE)
    at((0.95 + end) / 2, LANE)
    at(end - 0.35, LANE)
    for (const a of [-0.6, 0, 0.6]) at(end + Math.cos(a) * LOOP * (a ? 0.6 : 1), -Math.sin(a) * LOOP * 1.75)
    at(end - 0.35, -LANE)
    at((0.95 + end) / 2, -LANE)
    at(0.95, -LANE)
    // on to the next path
    const from = Math.atan2(p.z, p.x)
    const next = STOPS[(i + 1) % STOPS.length]
    let turn = from - Math.atan2(next.z, next.x)
    if (turn < 0) turn += Math.PI * 2
    const steps = Math.max(1, Math.round((turn - 0.7) / 0.5))
    for (let k = 1; k < steps; k++) {
      const a = from - 0.35 - ((turn - 0.7) * k) / steps
      way.push([Math.cos(a) * RING, Math.sin(a) * RING])
    }
  })
  return way
}
