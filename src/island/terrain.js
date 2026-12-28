// The shape of the island: one function for the height, used by the ground, the sea, and everything
// that stands on it. No Three.js here, so it can be tested on its own.
export const SIZE = 30 // the square of ground that is drawn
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

// Distance to the water's edge: positive on land. The coast has bays, and a cove for the pier in front.
export function shore(x, z) {
  const a = Math.atan2(z, x)
  const cove = Math.exp(-(((a - 1.15) / 0.3) ** 2)) * 1.2
  const radius = 9.6 + 0.7 * Math.sin(2 * a + 0.6) + 0.45 * Math.sin(3 * a - 1) + 0.25 * Math.sin(7 * a) - cove
  return radius - Math.hypot(x, z)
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
]
// The castle of the exams, on the high ground behind the houses. It is bigger than the other buildings,
// so people stand further in front of it and the camera stays further away.
export const CASTLE = { id: 'castle', x: 2.3, z: -5.7, turn: 0.05, front: 0.3, far: 2.2 }
export const PIER = { x: 3.35, z: 7.5, turn: 0.42 }
const PATHS = [...[HOME, ...PLOTS, CASTLE].map((p) => [0, 0, p.x, p.z]), [0.1, 4.4, 3.1, 6.9]]

export function pathDistance(x, z) {
  let best = Math.hypot(x, z) - 0.75 // the round square at the well
  for (const [ax, az, bx, bz] of PATHS) {
    const t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)))
    // a small wave keeps the paths from looking drawn with a ruler
    const wave = 0.16 * Math.sin(t * 7 + ax + bx) * Math.sin(Math.PI * t)
    const len = Math.hypot(bx - ax, bz - az)
    const px = ax + (bx - ax) * t - ((bz - az) / len) * wave
    const pz = az + (bz - az) * t + ((bx - ax) / len) * wave
    best = Math.min(best, Math.hypot(x - px, z - pz))
  }
  return best
}

// Where a lesson at a building takes place: the resident and Pip stand in front of the door, and the
// camera looks at them from `far` away.
export function visitSpot(plot, far = 7) {
  const f = [Math.sin(plot.turn), Math.cos(plot.turn)]
  const at = (ahead, side) => ({ x: plot.x + f[0] * ahead + f[1] * side, z: plot.z + f[1] * ahead - f[0] * side })
  const near = plot.front ?? 0
  return { resident: at(1.75 + near, -0.5), pip: at(1.8 + near, 0.5), camera: at(far + (plot.far ?? 0), 0.35), look: at(0.9 + near, 0), flag: at(1.15 + near, plot.x > 0 ? 1.25 : -1.25), turn: plot.turn }
}

// Trees would stand between the camera and a building.
const inView = (x, z) =>
  [...PLOTS, CASTLE].some((p) => {
    const f = [Math.sin(p.turn), Math.cos(p.turn)]
    const ahead = (x - p.x) * f[0] + (z - p.z) * f[1]
    const side = (x - p.x) * f[1] - (z - p.z) * f[0]
    return ahead > 0 && ahead < 8.5 && Math.abs(side) < 1.7 - ahead * 0.09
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
  const put = (kind, r, scale, fits, tries) => {
    for (let i = 0; i < tries; i++) {
      const x = (rnd() - 0.5) * 22
      const z = (rnd() - 0.5) * 22
      if (!fits(x, z, r) || taken.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + r)) continue
      const item = { x, z, r, y: heightAt(x, z), turn: rnd() * Math.PI * 2, scale: scale * (0.8 + rnd() * 0.45), tint: rnd() }
      taken.push(item)
      out[kind].push(item)
    }
  }
  const back = (x, z, r) => isFree(x, z, r) && !inView(x, z) && z < 1.5 + Math.abs(x) * 0.25
  const beach = (x, z) => shore(x, z) > 0.55 && shore(x, z) < 1.35 && Math.hypot(x - PIER.x, z - PIER.z) > 2.2
  put('palm', 0.75, 1, beach, 190)
  put('tree_single_A', 0.42, 1.15, back, 420)
  put('tree_single_B', 0.42, 1.15, back, 700)
  put('bush', 0.2, 1.1, isFree, 160)
  put('rock_single_C', 0.3, 1.6, (x, z) => shore(x, z) > -0.5 && shore(x, z) < 0.7 && Math.hypot(x - PIER.x, z - PIER.z) > 2, 110)
  put('rock_single_A', 0.2, 1.4, isFree, 25)
  put('flower', 0.12, 1.15, isFree, 620)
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
export const DEEP = { y: -60, bottom: 15, meters: 120 }
export const diveLevel = (depth) => -DEEP.bottom * Math.min(1, depth / DEEP.meters)
export function pierSpot(tall = false) {
  const f = [Math.sin(PIER.turn), Math.cos(PIER.turn)]
  const at = (ahead) => ({ x: PIER.x + f[0] * ahead, z: PIER.z + f[1] * ahead })
  return { camera: at(tall ? 7.5 : 6.5), look: at(1.9), sign: at(1) }
}

// Plants and rocks keep clear of the beach of the crates and of the picnic table.
export function clearOfGames(x, z) {
  const b = beachSpot()
  if ([b.pip, b.pile, b.crate].some((p) => Math.hypot(p.x - x, p.z - z) < 1.15)) return false
  const dx = x - TABLE.x
  const dz = z - TABLE.z
  return !(Math.abs(dx) < 1.75 && dz > -1.6 && dz < 3.2)
}
