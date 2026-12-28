// Where a decoration may stand. No Three.js here, so it can be tested on its own.
import { decorKind } from '../lib/decor.js'
import { isWinter } from '../winter/season.js'
import { ARCH, beachSpot, BENCHES, BIG, CASTLE, HOME, LANDS, nature, pathDistance, PIER, PLOTS, PROPS, shore, TABLE, WRECK } from './terrain.js'

const near = (p, x, z, r) => Math.hypot(p.x - x, p.z - z) < r
const SOLID = ['tree_single_A', 'tree_single_B', 'palm', 'rock_single_C']
export const WINTER_SPOTS = [{ x: -1.75, z: 3 }, { x: 2.35, z: 3.5 }] // the snowman and the decorated tree
const pierMiddle = { x: PIER.x + Math.sin(PIER.turn) * 1.4, z: PIER.z + Math.cos(PIER.turn) * 1.4 }

// `open` lists the lands without mist, `others` what already stands there.
export function canPlace(kind, x, z, { open, others = [] }) {
  const { r, sea } = decorKind(kind)
  if (LANDS.some((l) => !open.includes(l.id) && near(l, x, z, 8 + r))) return false
  if (others.some((o) => near(o, x, z, (r + decorKind(o.kind).r) * 0.85))) return false
  if (near(pierMiddle, x, z, 1.7 + r)) return false
  if (near(WRECK, x, z, 1.5 + r) || near(ARCH, x, z, 3.2 + r)) return false
  const d = shore(x, z)
  if (sea) return d < -1.2 && d > -7
  return (
    d > 0.3 + r * 0.45 &&
    pathDistance(x, z) > 0.42 + r * 0.65 &&
    [HOME, ...PLOTS].every((p) => !near(p, x, z, 1.35 + r * 0.7)) &&
    !near(CASTLE, x, z, 1.9 + r * 0.7) &&
    !near({ x: 1.05, z: -3.3 }, x, z, 0.4 + r) && // Pip
    !(Math.abs(x - TABLE.x) < 1.15 + r * 0.8 && Math.abs(z - TABLE.z) < 1.05 + r * 0.8) && // the picnic table with its benches
    BIG.every(([, bx, bz, , s]) => !near({ x: bx, z: bz }, x, z, s * 0.95 + r * 0.6)) &&
    PROPS.every(([, px, pz]) => !near({ x: px, z: pz }, x, z, 0.22 + r)) &&
    BENCHES.every((b) => !near(b, x, z, 0.35 + r * 0.8)) &&
    (!isWinter() || WINTER_SPOTS.every((p) => !near(p, x, z, 0.4 + r * 0.8))) &&
    SOLID.every((k) => nature()[k].every((it) => !near(it, x, z, 0.2 + r * 0.8)))
  )
}

// The free place nearest to a point, looked for in growing circles; null when there is none around.
export function freeSpot(kind, x, z, around) {
  for (let d = 0; d < 16; d += 0.3)
    for (let i = 0, n = Math.max(1, Math.round(d * 12)); i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 1.2
      const at = { x: x + Math.cos(a) * d, z: z + Math.sin(a) * d }
      if (canPlace(kind, at.x, at.z, around)) return at
    }
  return null
}

// Small plants give way to what is put on them.
export const without = (plants, decor) => (decor.length ? plants.filter((p) => decor.every((d) => !near(d, p.x, p.z, decorKind(d.kind).r + p.r * 0.6))) : plants)

const { pip, pile, crate } = beachSpot()
const BEACH = { pip, pile, crate }
// Decorations between the camera and a lesson, or in the picture of a mini game, step aside.
export function inTheWay(d, visited, game) {
  if (game === 'falling') return !!decorKind(d.kind).sea || Object.values(BEACH).some((p) => near(d, p.x, p.z, 1.3))
  if (game) return true
  if (!visited) return false
  const f = [Math.sin(visited.turn), Math.cos(visited.turn)]
  const ahead = (d.x - visited.x) * f[0] + (d.z - visited.z) * f[1]
  const side = (d.x - visited.x) * f[1] - (d.z - visited.z) * f[0]
  return ahead > 0.6 && ahead < 13 && Math.abs(side) < 2.1
}
