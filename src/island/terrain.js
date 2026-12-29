// The shape of the island: one function for the height, used by the ground, the sea, and everything
// that stands on it. No Three.js here, so it can be tested on its own.
import { DIVES } from '../lib/games.js'

export const SIZE = 48 // the square of ground that is drawn, with its middle at z = MIDDLE
export const MIDDLE = -4
export const PLATEAU = 0.62 // height of the grass

export function random(seed) {
  let s = seed
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

// The lands that appear one after the other when the village grows, each joined to the first one by a neck
// of grass. Which plots they have and when they open is in lib/village.js.
export const LANDS = [
  { id: 'east', x: 14.6, z: -2.6, from: [6.5, -2.4], wave: 0.8 },
  { id: 'west', x: -14.6, z: -2.9, from: [-6.5, -2.2], wave: 2.4 },
  { id: 'north', x: 0.6, z: -15.8, from: [0.3, -7], wave: 4.1 },
]
const LAND_SIZE = 6.9

const union = (a, b, k = 1.6) => {
  const h = Math.max(0, k - Math.abs(a - b)) / k
  return Math.max(a, b) + (h * h * k) / 4
}
const segment = (x, z, [ax, az], [bx, bz]) => {
  const t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)))
  const px = x - ax - (bx - ax) * t
  const pz = z - az - (bz - az) * t
  return Math.sqrt(px * px + pz * pz)
}

// Distance to the water's edge: positive on land.
export function shore(x, z) {
  let d = firstShore(x, z)
  for (const l of LANDS) {
    const r = Math.sqrt((x - l.x) ** 2 + (z - l.z) ** 2)
    const a = Math.atan2(z - l.z, x - l.x)
    const land = LAND_SIZE + 0.4 * Math.sin(2 * a + l.wave) + 0.22 * Math.sin(5 * a + l.wave * 2) - r
    d = union(d, union(land, 3.1 - segment(x, z, l.from, [l.x, l.z])))
  }
  return d
}

// The first land. Its coast has bays, and a cove for the pier in front.
function firstShore(x, z) {
  const a = Math.atan2(z, x)
  const cove = Math.exp(-(((a - 1.15) / 0.3) ** 2)) * 1.2
  const radius = 9.6 + 0.7 * Math.sin(2 * a + 0.6) + 0.45 * Math.sin(3 * a - 1) + 0.25 * Math.sin(7 * a) - cove
  return radius - Math.sqrt(x * x + z * z)
}

export function heightAt(x, z) {
  const d = shore(x, z)
  // The sand dips below the sea a little before the coast line; the sea itself draws the soft edge.
  if (d < 0) return Math.max(-1.4, d * 0.42 - 0.12)
  const beach = -0.12 + 0.28 * smooth(-0.3, 1.4, d)
  return beach + (PLATEAU - 0.16) * smooth(1.45, 2.15, d)
}

// The well stands in the middle; the five topics and the explorer's home stand around it.
export const HOME = { id: 'home', x: -0.2, z: -4.3, turn: 0 }
export const PLOTS = [
  { id: 'p1', x: -4.5, z: -2.2, turn: 0.5 },
  { id: 'p2', x: 4.4, z: -2.3, turn: -0.5 },
  { id: 'p3', x: -4.3, z: 2.2, turn: 0.75 },
  { id: 'p4', x: 4.6, z: 1.9, turn: -0.75 },
  { id: 'p5', x: 0.1, z: 4.4, turn: 0.15 },
  // Two rows on every new land; the back row looks through the gap of the front row.
  { id: 'e1', x: 13, z: -4.7, turn: 0.45 },
  { id: 'e2', x: 16.3, z: -4.6, turn: -0.45 },
  { id: 'e3', x: 12.9, z: -1.3, turn: 0.2 },
  { id: 'e4', x: 16.3, z: -1.2, turn: -0.2 },
  { id: 'w1', x: -13, z: -5, turn: -0.45 },
  { id: 'w2', x: -16.3, z: -4.9, turn: 0.45 },
  { id: 'w3', x: -12.9, z: -1.6, turn: -0.2 },
  { id: 'w4', x: -16.3, z: -1.5, turn: 0.2 },
  { id: 'n1', x: -1.4, z: -15.6, turn: 0.3 },
  { id: 'n2', x: 2.6, z: -15.5, turn: -0.3 },
  { id: 'n3', x: 0.6, z: -18.4, turn: 0 },
]
const FIRST = 5 // so many plots are on the first land
export const plotById = (id) => PLOTS.find((p) => p.id === id)
// The castle of the exams, on the high ground behind the houses. It is bigger than the other buildings,
// so people stand further in front of it and the camera stays further away.
export const CASTLE = { id: 'castle', x: 2.3, z: -5.7, turn: 0.05, front: 0.3, far: 2.2 }
export const PIER = { x: 3.35, z: 7.5, turn: 0.42 }
const PATHS = [
  ...[HOME, ...PLOTS.slice(0, FIRST), CASTLE].map((p) => [0, 0, p.x, p.z]),
  [0.1, 4.4, 3.1, 6.9],
  // to the other lands, and from the middle of each to its plots
  [4.4, -2.3, 14.6, -2.6],
  [-4.5, -2.2, -14.6, -2.9],
  [-0.2, -4.3, 0.65, -8],
  [0.65, -8, 0.6, -14.4],
  ...PLOTS.slice(FIRST).map((p) => {
    const land = LANDS.find((l) => l.id[0] === p.id[0])
    return [land.x, land.id === 'north' ? -14.4 : land.z, p.x, p.z]
  }),
]

// Asked for hundreds of thousands of points when the ground is painted, so far paths are skipped early.
const LINES = PATHS.map(([ax, az, bx, bz]) => ({ ax, az, dx: bx - ax, dz: bz - az, len: Math.sqrt((bx - ax) ** 2 + (bz - az) ** 2), phase: ax + bx }))
export function pathDistance(x, z) {
  let best = Math.sqrt(x * x + z * z) - 0.75 // the round square at the well
  for (let i = 0; i < LINES.length; i++) {
    const { ax, az, dx, dz, len, phase } = LINES[i]
    const reach = best + 0.2
    if (Math.abs(x - ax - dx / 2) > Math.abs(dx) / 2 + reach || Math.abs(z - az - dz / 2) > Math.abs(dz) / 2 + reach) continue
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (len * len)))
    // a small wave keeps the paths from looking drawn with a ruler
    const wave = 0.16 * Math.sin(t * 7 + phase) * Math.sin(Math.PI * t)
    const px = x - ax - dx * t + (dz / len) * wave
    const pz = z - az - dz * t - (dx / len) * wave
    best = Math.min(best, Math.sqrt(px * px + pz * pz))
  }
  return best
}

// Where a lesson at a building takes place: the resident and Pip stand in front of the door, and the
// camera looks at them from `far` away.
export function visitSpot(plot, far = 7) {
  const f = [Math.sin(plot.turn), Math.cos(plot.turn)]
  const at = (ahead, side) => ({ x: plot.x + f[0] * ahead + f[1] * side, z: plot.z + f[1] * ahead - f[0] * side })
  const near = plot.front ?? 0
  return { resident: at(1.75 + near, -0.5), pip: at(1.8 + near, 0.5), hero: at(1.95 + near, -1.15), camera: at(far + (plot.far ?? 0), 0.35), look: at(0.9 + near, 0), flag: at(1.15 + near, plot.x > 0 ? 1.25 : -1.25), turn: plot.turn }
}

// Trees would stand between the camera and a building.
const inView = (x, z) =>
  [...PLOTS, CASTLE].some((p) => {
    const f = [Math.sin(p.turn), Math.cos(p.turn)]
    const ahead = (x - p.x) * f[0] + (z - p.z) * f[1]
    const side = (x - p.x) * f[1] - (z - p.z) * f[0]
    return ahead > 0 && ahead < 8.5 && Math.abs(side) < 1.7 - ahead * 0.09
  })

// Would a building at `other` stand between the camera and the people at `plot`?
export function hides(other, plot, far = 11) {
  if (other === plot) return false
  const f = [Math.sin(plot.turn), Math.cos(plot.turn)]
  const ahead = (other.x - plot.x) * f[0] + (other.z - plot.z) * f[1]
  const side = (other.x - plot.x) * f[1] - (other.z - plot.z) * f[0]
  return ahead > 1 && ahead < far + 1 && Math.abs(side) < 3.6
}

// Palms spread their leaves wide, and stand on the beach where the camera of a lesson may be.
const palmInView = (x, z) =>
  [...PLOTS, CASTLE].some((p) => {
    const f = [Math.sin(p.turn), Math.cos(p.turn)]
    const ahead = (x - p.x) * f[0] + (z - p.z) * f[1]
    return ahead > 0 && ahead < 12.5 && Math.abs((x - p.x) * f[1] - (z - p.z) * f[0] - 0.2) < 2.5
  })

// Room for something of radius `r`: on the grass, off the paths, clear of the buildings.
export function isFree(x, z, r = 0.3) {
  if (shore(x, z) < 2.2 + r) return false
  if (pathDistance(x, z) < 0.42 + r) return false
  if (Math.hypot(x - 1.05, z + 2.6) < 1.1 + r) return false // Pip stands here, in sight
  return [HOME, ...PLOTS, CASTLE].every((p) => Math.hypot(x - p.x, z - p.z) > 1.55 + r)
}

// Trees, bushes, rocks and palms. The same seed always gives the same island.
export function scatter(seed = 7) {
  const rnd = random(seed)
  const out = { tree_single_A: [], tree_single_B: [], bush: [], rock_single_A: [], rock_single_C: [], flower: [], palm: [] }
  const taken = []
  const put = (kind, r, scale, fits, tries, land = { x: 0, z: 0, width: 22 }) => {
    for (let i = 0; i < tries; i++) {
      const x = land.x + (rnd() - 0.5) * land.width
      const z = land.z + (rnd() - 0.5) * land.width
      if (!fits(x, z, r) || taken.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + r)) continue
      const item = { x, z, r, y: heightAt(x, z), turn: rnd() * Math.PI * 2, scale: scale * (0.8 + rnd() * 0.45), tint: rnd() }
      taken.push(item)
      out[kind].push(item)
    }
  }
  const back = (x, z, r) => isFree(x, z, r) && !inView(x, z) && z < 1.5 + Math.abs(x) * 0.25
  const beach = (x, z) => shore(x, z) > 0.55 && shore(x, z) < 1.35 && Math.hypot(x - PIER.x, z - PIER.z) > 2.2 && !palmInView(x, z)
  put('palm', 0.75, 1, beach, 190)
  put('tree_single_A', 0.42, 1.15, back, 420)
  put('tree_single_B', 0.42, 1.15, back, 700)
  put('bush', 0.2, 1.1, isFree, 160)
  put('rock_single_C', 0.3, 1.6, (x, z) => shore(x, z) > -0.5 && shore(x, z) < 0.7 && Math.hypot(x - PIER.x, z - PIER.z) > 2, 110)
  put('rock_single_A', 0.2, 1.4, isFree, 25)
  put('flower', 0.12, 1.15, isFree, 620)
  for (const l of LANDS) {
    const land = { ...l, width: 13 }
    const behind = (x, z, r) => isFree(x, z, r) && !inView(x, z) && z < l.z + 1.5
    put('palm', 0.75, 1, beach, 60, land)
    put('tree_single_A', 0.42, 1.15, behind, 130, land)
    put('tree_single_B', 0.42, 1.15, behind, 130, land)
    put('bush', 0.2, 1.1, isFree, 45, land)
    put('rock_single_A', 0.2, 1.4, isFree, 12, land)
    put('flower', 0.12, 1.15, isFree, 180, land)
  }
  return out
}

// ---- Places of the mini games ----
// Falling words: a stretch of beach seen from the sea. Pip waits on the sand, the crates come down
// over the shallow water, and the caught ones are piled up on the other side.
const BEACH_ANGLE = 2.15
const waterline = (a) => {
  let r = 6
  while (shore(Math.cos(a) * r, Math.sin(a) * r) > 0) r += 0.02
  return r
}
export function beachSpot(tall = false) {
  const o = [Math.cos(BEACH_ANGLE), Math.sin(BEACH_ANGLE)]
  const r = waterline(BEACH_ANGLE)
  // `out` runs from the waterline to the sea, `side` to the right as seen from the sea
  const at = (out, side) => ({ x: o[0] * (r + out) + o[1] * side, z: o[1] * (r + out) - o[0] * side })
  const wide = tall ? 1 : 1.75
  return { pip: at(-0.8, -wide), pile: at(-0.85, wide), crate: at(0.75, 0), camera: at(tall ? 11 : 9, 0), look: at(-0.4, 0), turn: Math.atan2(o[0], o[1]), top: tall ? 2.35 : 2.6 }
}

// Memory cards: a picnic table on the grass in the west, seen from above. The board gets the size
// that suits the screen, `ppu` is how many pixels one step of the island is there.
export const TABLE = { x: -6.2, z: 0.1, height: 0.46 }
const LOOK_DOWN = 1.08
export function tableView(width, height, fov = 38) {
  const tall = width < height
  const steep = Math.sin(LOOK_DOWN)
  const ppu = tall ? (0.78 * width) / 1 : (0.54 * height) / (1.05 * steep)
  const w = tall ? 1 : Math.min(1.7, (0.86 * width) / ppu)
  const d = tall ? Math.min(1.6, (0.62 * height) / (ppu * steep)) : 1.05
  const dist = height / (2 * Math.tan((fov * Math.PI) / 360) * ppu)
  const z = TABLE.z - (0.12 * height) / (ppu * steep) // leaves room above the board for the bar and Pip
  return { w, d, ppu, look: { x: TABLE.x, z }, camera: { x: TABLE.x, up: steep * dist, z: z + Math.cos(LOOK_DOWN) * dist } }
}

// Treasure dive: the start is at the end of the pier; the sea below it is a place of its own.
export const DEEP = { y: -60, bottom: { 1: 15, 2: 22, 3: 31 } } // by the level of the pier
export const diveLevel = (depth, level = 1) => -DEEP.bottom[level] * Math.min(1, depth / DIVES[level].meters)
export function pierSpot(tall = false) {
  const f = [Math.sin(PIER.turn), Math.cos(PIER.turn)]
  const at = (ahead) => ({ x: PIER.x + f[0] * ahead, z: PIER.z + f[1] * ahead })
  return { camera: at(tall ? 7.5 : 6.5), look: at(1.9), sign: at(1) }
}

// Where the mini games are, for the camera and the sparkles when one is repaired or improved.
export const GAME_SPOTS = { falling: beachSpot().pile, dive: { ...pierSpot().sign, y: 0.45 }, memory: { x: TABLE.x, z: TABLE.z } }

// Plants and rocks keep clear of the beach of the crates and of the picnic table.
export function clearOfGames(x, z) {
  const b = beachSpot()
  if ([b.pip, b.pile, b.crate].some((p) => Math.hypot(p.x - x, p.z - z) < 1.15)) return false
  const dx = x - TABLE.x
  const dz = z - TABLE.z
  return !(Math.abs(dx) < 1.75 && dz > -1.6 && dz < 3.2)
}

// Things people use, placed by hand along the paths.
export const PROPS = [
  ['streetlight', 1.35, -1.25, 0.8, 1.15],
  ['streetlight', -1.45, -1.15, 2.4, 1.15],
  ['streetlight', 1.2, 2.9, 0.4, 1.15],
  ['barrel', 2.55, 5.85, 0, 1.5],
  ['crate_A_big', 2.25, 5.5, 0.4, 1.5],
  ['crate_long_A', 3.95, 6.3, 0.9, 1.5],
  ['sack', 2.7, 5.4, 0.4, 1.8],
  ['wheelbarrow', -1.7, -4.6, 0.8, 1.4],
]
export const BENCHES = [
  { x: 1.3, z: 1.45, turn: -2.4 },
  { x: -1.35, z: 1.25, turn: 2.3 },
]
export const BIG = [
  ['mountain_A_grass_trees', -2.6, -6.1, 0.4, 1.55],
  ['hills_A_trees', -6.4, -3.6, 1, 1.15],
  ['hills_B', 5.9, -4.6, 0.3, 1.25],
]

// The plants and rocks of the island (small ones are not drawn: the lawn is wild at first, see wild.js, and
// bare after that; the fireflies still fly where the flowers would be), clear of the hills and the things placed by hand.
let grown
export function nature() {
  if (grown) return grown
  const free = (it) => BIG.every(([, x, z, , s]) => Math.hypot(it.x - x, it.z - z) > s * 0.95) && PROPS.every(([, x, z]) => Math.hypot(it.x - x, it.z - z) > 0.4) && BENCHES.every((b) => Math.hypot(it.x - b.x, it.z - b.z) > 0.6) && Math.hypot(it.x - WRECK.x, it.z - WRECK.z) > 1.9 && clearOfGames(it.x, it.z)
  grown = Object.fromEntries(Object.entries(scatter()).map(([k, v]) => [k, v.filter(free)]))
  return grown
}

// Pip's ship ran aground here, and a rock arch stands in the sea.
export const WRECK = { x: 9.3, z: 5.9, turn: -0.75 }
export const MERCHANT = { x: 0.1, z: 10.3, turn: 0.12 } // the trading boat of the special week
export const ARCH = { x: -12.6, z: 10.4, turn: 0.55 }
