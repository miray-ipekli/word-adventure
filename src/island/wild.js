// What grows wild on the island and what the wreck left on the beach. It takes up room until it is cleared
// for a few coins. No Three.js here, so it can be tested on its own.
//
// profile.village.wild = { seen, grown: { [id]: { kind, x, z } }, cleared: { [id]: coins } }
//   seen     the last stretch of 8 hours that was looked at
//   grown    what came up later; an entry goes away when it is cleared
//   cleared  what is gone, with the coins it took (less than nothing when more was found below it)
//
// What stands there from the beginning is not saved: every place has a fixed square of the island as its id.
import { DECOR, decorKind, standing } from '../lib/decor.js'
import { coinsOf, openRegions } from '../lib/village.js'
import { roomAt } from './placing.js'
import { LANDS, random, shore, visitSpot, PLOTS, CASTLE, HOME } from './terrain.js'

export const WILD = [
  { id: 'weeds', icon: '🌿', en: 'weeds', tr: 'yabani otlar', price: 2, r: 0.42 },
  { id: 'thorns', icon: '🥀', en: 'thorn bush', tr: 'dikenli çalı', price: 4, r: 0.5 },
  { id: 'log', icon: '🪵', en: 'log', tr: 'kütük', price: 6, r: 0.52 },
  { id: 'boulder', icon: '🪨', en: 'big rock', tr: 'büyük kaya', price: 8, r: 0.55 },
  { id: 'crate', icon: '📦', en: 'broken crate', tr: 'kırık sandık', price: 5, r: 0.4 },
  { id: 'barrel', icon: '🛢️', en: 'broken barrel', tr: 'kırık fıçı', price: 5, r: 0.4 },
]
const byId = new Map(WILD.map((w) => [w.id, w]))
export const wildKind = (id) => byId.get(id)

export const WILD_HOURS = 8
export const WILD_EACH = 2 // so many come up in that time
export const WILD_MAX = 8 // nothing more comes up while so many stand on the open lands
const slotOf = (now) => Math.floor(now / (WILD_HOURS * 3600e3))

const hash = (text) => {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return random(h)
}
const near = (p, x, z, r) => Math.hypot(p.x - x, p.z - z) < r

const GRASS = ['weeds', 'weeds', 'weeds', 'weeds', 'thorns', 'thorns', 'thorns', 'log', 'log', 'boulder']
const kindAt = (x, z, rnd) => (shore(x, z) < 1.75 ? ['crate', 'barrel'][Math.floor(rnd() * 2)] : GRASS[Math.floor(rnd() * GRASS.length)])

// People stand in front of the doors, and Pip needs a clear way.
const DOORS = [HOME, CASTLE, ...PLOTS].flatMap((p) => {
  const { resident, pip, hero } = visitSpot(p)
  return [resident, pip, hero]
})
const fits = (kind, x, z, around) => {
  const { r } = byId.get(kind)
  return roomAt({ r }, x, z, around) && DOORS.every((d) => !near(d, x, z, r + 0.2))
}

// The wild island of the first day: at most one thing in every square, always the same.
const STEP = 1.1
let first
export function firstWild() {
  if (first) return first
  first = []
  const open = LANDS.map((l) => l.id)
  for (let i = -22; i <= 22; i++)
    for (let j = -25; j <= 12; j++) {
      const id = `${i}_${j}`
      const rnd = hash(id)
      const [x, z] = [(i + 0.2 + rnd() * 0.6) * STEP, (j + 0.2 + rnd() * 0.6) * STEP].map((n) => Math.round(n * 100) / 100)
      const kind = kindAt(x, z, rnd)
      const turn = rnd() * 6.28
      if (shore(x, z) < 1.75 && rnd() > 0.3) continue // the beach stays mostly clear
      if (fits(kind, x, z, { open, others: first })) first.push({ id, kind, x, z, turn, r: byId.get(kind).r })
    }
  return first
}

const inOpen = (open) => (w) => LANDS.every((l) => open.includes(l.id) || !near(l, w.x, w.z, 8 + w.r))

// Everything wild that stands on the open lands now.
export function wildOf(profile, open = openRegions(profile)) {
  const wild = profile.village?.wild
  if (!wild) return []
  const later = Object.entries(wild.grown)
    .filter(([, g]) => byId.has(g.kind))
    .map(([id, g]) => ({ id, ...g, turn: hash(id)() * 6.28, r: byId.get(g.kind).r }))
  // Never through a decoration: a place can become free for wild plants after something was put next to it.
  const decor = standing(profile)
  const first = firstWild().filter((w) => decor.every((d) => !near(d, w.x, w.z, (w.r + decorKind(d.kind).r) * 0.8)))
  return [...first, ...later].filter((w) => !(w.id in wild.cleared)).filter(inOpen(open))
}

// The first time it makes the island wild, except where decorations stand already. After that something new
// comes up every 8 hours, in the same places on every device. Returns the same object when nothing changed.
export function growWild(profile, now = Date.now()) {
  const { village } = profile
  if (!village) return profile
  const slot = slotOf(now)
  const decor = standing(profile)
  if (!village.wild) {
    const taken = firstWild().filter((w) => !roomFor(w, decor))
    return { ...profile, village: { ...village, wild: { seen: slot, grown: {}, cleared: Object.fromEntries(taken.map((w) => [w.id, 0])) } } }
  }
  const { seen, grown, cleared } = village.wild
  if (slot <= seen) return profile
  const open = openRegions(profile)
  const there = wildOf(profile, open)
  const count = Math.min(WILD_MAX - there.length, (slot - seen) * WILD_EACH)
  const next = { ...grown }
  const others = [...decor, ...there]
  for (let n = 0; n < count; n++) {
    const id = `r${slot - Math.floor(n / WILD_EACH)}_${n % WILD_EACH}`
    if (id in next || id in cleared) continue
    const at = findRoom(hash(`${profile.id}${id}`), open, others)
    if (!at) continue
    next[id] = at
    others.push({ ...at, r: byId.get(at.kind).r })
  }
  return { ...profile, village: { ...village, wild: { seen: slot, grown: next, cleared } } }
}

const roomFor = (w, decor) => decor.every((d) => !near(d, w.x, w.z, w.r + 0.45))

function findRoom(rnd, open, others) {
  const lands = [{ x: 0, z: 0, width: 19 }, ...LANDS.filter((l) => open.includes(l.id)).map((l) => ({ ...l, width: 13 }))]
  for (let i = 0; i < 300; i++) {
    const land = lands[Math.floor(rnd() * lands.length)]
    const [x, z] = [land.x, land.z].map((c) => Math.round((c + (rnd() - 0.5) * land.width) * 100) / 100)
    const kind = kindAt(x, z, rnd)
    if (fits(kind, x, z, { open, others })) return { kind, x, z }
  }
  return null
}

// ---- Clearing ----
// Now and then something lies below: a few coins or a small decoration. It is decided by the place and the
// explorer, so trying again or another device never changes it.
const SMALL = DECOR.filter((d) => d.price <= 10 && !d.sea)
export function foundBelow(profile, w) {
  const rnd = hash(`${w.id}/${profile.id}`)
  const luck = rnd()
  if (luck < 0.14) return { coins: byId.get(w.kind).price + 3 + Math.floor(rnd() * 8) }
  if (luck < 0.2) return { decor: SMALL[Math.floor(rnd() * SMALL.length)].id }
  return null
}

export function clearWild(profile, id, now = Date.now()) {
  const w = wildOf(profile).find((x) => x.id === id)
  if (!w) return profile
  const { price } = byId.get(w.kind)
  if (price > coinsOf(profile)) return profile
  const found = foundBelow(profile, w)
  const { [id]: gone, ...grown } = profile.village.wild.grown
  const village = { ...profile.village, wild: { ...profile.village.wild, grown, cleared: { ...profile.village.wild.cleared, [id]: price - (found?.coins ?? 0) } } }
  if (found?.decor) village.decor = { ...village.decor, [`wild-${id}`]: { kind: found.decor, price: 0, at: now, x: 0, z: 0, turn: 0, out: false, moved: now } }
  return { ...profile, village }
}
