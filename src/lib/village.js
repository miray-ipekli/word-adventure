// The life on the island: coins and buildings. No browser code here, so it can be tested on its own.
//
// profile.village = { at, from, built: { [topicId]: { at, price, plot } }, decor, wild }
//   at     when the explorer first came to the island
//   from   the XP they had by then; it turns into the welcome gift
//   built  the buildings they put up, with the price paid and the place they chose
//   decor  the decorations they bought (see decor.js); missing until the first one
//   games  the places of mini games that were repaired (see places.js)
//   pets   the names of the animals: { [id]: { name, at } }, the latest one counts
//   fed    the days on which every animal ate (see pets.js)
//   week, weeks  the special week and its finished tasks (see week.js)
//   gifts, visits  presents from and to other islands (see visit.js)
//   wild   what grows wild on the island and was cleared (see island/wild.js)
//
// The coins themselves are not saved. They follow from the XP, which only grows and is counted per device,
// and from the buildings and decorations, which are only added. So two devices can always be put together.
import { LEVELS, TOPICS } from '../data/topics.js'
import { totalXp } from './progress.js'
import { bestBox, wordsFor } from './srs.js'

export const XP_PER_COIN = 5 // two coins for a right answer, about 17 for a lesson
export const PRICES = [0, 30, 45, 60, 75, 90] // the first building is a present; the last price stays
export const FED_COINS = 2 // for a meal of an animal
export const GROWS = [{ times: 3, coins: 10 }, { times: 10, coins: 25 }] // so many meals until it is young, and grown up
export const TASK_COINS = 5 // for every finished task of a special week
export const GIFT_COINS = 3 // for a present that somebody brought
export const VISIT_COINS = 2 // for bringing one
export const GIFT_MAX = PRICES[1] + PRICES[2] + PRICES[3]

export function startVillage(profile, now = Date.now()) {
  return profile.village ? profile : { ...profile, village: { at: now, from: totalXp(profile), built: {} } }
}

const coinsFor = (xp) => Math.floor(xp / XP_PER_COIN)

export const giftOf = (village) => Math.min(GIFT_MAX, coinsFor(village?.from ?? 0))

// Two devices that build at the same moment can spend the same coins; the purse then stays empty until
// the difference is earned, and nothing is taken away.
export function coinsOf(profile) {
  const { village } = profile
  if (!village) return 0
  const spent = [...Object.values(village.built), ...Object.values(village.decor ?? {})].reduce((sum, b) => sum + b.price, 0)
  const raised = Object.values(village.steps ?? {}).reduce((sum, steps) => sum + Object.keys(steps).length, 0) * STEP_COINS
  const worn = Object.values(village.wear ?? {}).reduce((sum, w) => sum + w.price, 0)
  const repaired = Object.values(village.games ?? {}).reduce((sum, g) => sum + g.price, 0)
  const cleared = Object.values(village.wild?.cleared ?? {}).reduce((sum, n) => sum + n, 0)
  const thanks = Object.values(village.friends ?? {}).flatMap(Object.values).reduce((sum, n) => sum + n, 0)
  const weekly = Object.values(village.weeks ?? {}).reduce((sum, tasks) => sum + Object.keys(tasks).length, 0) * TASK_COINS
  const social = Object.keys(village.gifts ?? {}).length * GIFT_COINS + Object.keys(village.visits ?? {}).length * VISIT_COINS
  const meals = Object.values(village.fed ?? {}).map(Object.values)
  const fed = meals.flat().reduce((sum, n) => sum + n, 0) + meals.reduce((sum, m) => sum + GROWS.reduce((s, g) => s + (m.length >= g.times ? g.coins : 0), 0), 0)
  return Math.max(0, giftOf(village) + coinsFor(Math.max(0, totalXp(profile) - village.from)) + thanks + weekly + social + raised + fed - spent - worn - cleared - repaired)
}

// An exam that was passed at any level, also in the time of the old map.
export const hasFlag = (profile, topicId) => LEVELS.some((l) => !!profile.islands?.[`${l.id}:${topicId}`]?.examPassedAt)

// A topic conquered earlier brings its building along for free, and does not make the next one dearer.
// ---- Places ----
// The island grows: a new land comes out of the mist after so many buildings. There is always room left.
export const REGIONS = [
  { id: 'first', opens: 0, plots: ['p1', 'p2', 'p3', 'p4', 'p5'] },
  { id: 'east', opens: 4, plots: ['e1', 'e2', 'e3', 'e4'] },
  { id: 'west', opens: 8, plots: ['w1', 'w2', 'w3', 'w4'] },
  { id: 'north', opens: 12, plots: ['n1', 'n2', 'n3'] },
]
const PLOT_ORDER = REGIONS.flatMap((r) => r.plots)

// Which topic stands where: { [plot]: topicId }. Topics conquered on the old map, and the later one of two
// buildings that two devices put on the same plot, get the first free place.
export function layout(profile) {
  const built = Object.entries(profile.village?.built ?? {}).sort(([a, x], [b, y]) => x.at - y.at || (a < b ? -1 : 1))
  const places = {}
  const waiting = []
  for (const [id, { plot }] of built) {
    if (PLOT_ORDER.includes(plot) && !places[plot]) places[plot] = id
    else waiting.push(id)
  }
  for (const { id } of TOPICS) if (!profile.village?.built[id] && hasFlag(profile, id)) waiting.push(id)
  for (const id of waiting) places[PLOT_ORDER.find((p) => !places[p])] = id
  return places
}

export function openRegions(profile) {
  const places = layout(profile)
  const count = Object.keys(places).length
  return REGIONS.filter((r) => count >= r.opens || r.plots.some((p) => places[p])).map((r) => r.id)
}

export const isBuilt = (profile, topicId) => !!profile.village?.built[topicId] || hasFlag(profile, topicId)

export function nextPrice(profile) {
  const count = Object.keys(profile.village?.built ?? {}).length
  return PRICES[Math.min(count, PRICES.length - 1)]
}

export function buildOn(profile, topicId, plot, now = Date.now()) {
  const price = nextPrice(profile)
  if (!profile.village || isBuilt(profile, topicId) || price > coinsOf(profile) || layout(profile)[plot]) return profile
  return { ...profile, village: { ...profile.village, built: { ...profile.village.built, [topicId]: { at: now, price, plot, grows: true } } } }
}

// ---- Growing ----
// A building grows from 1 to 3 with the words of its topic that were answered right at least once. A word
// that was only marked "I know this" does not count yet. A wrong answer later never makes it smaller, and
// neither does another level: the level where the explorer got furthest counts.
export const GROW_AT = [0, 1 / 3, 5 / 6]
const learned = (card) => bestBox(card) >= 2 && card.right > 0

export function growth(profile, topicId) {
  const items = wordsFor(profile).filter((w) => w.topic === topicId && !w.easy)
  const all = LEVELS.map(({ id }) => {
    const list = items.filter((w) => w.level === id)
    const known = list.filter((w) => learned(profile.cards[w.id])).length
    const needs = GROW_AT.map((share) => Math.ceil(share * list.length))
    const level = list.length ? needs.filter((n) => known >= n).length : 1
    return { id, level, known, next: needs[level] ?? null }
  })
  const top = Math.max(...all.map((g) => g.level))
  const { level, known, next } = all.find((g) => g.id === profile.level && g.level === top) ?? all.find((g) => g.level === top)
  return { level, known, next }
}

// ---- Rising step by step ----
// A building starts as a foundation. The first three steps come with every lesson, story or role-play that
// is finished there; the last two with the words of its topic (levels 2 and 3 above).
// village.steps = { [topic]: { [step]: when } } is only added to, and every step brings some coins.
// Buildings from before this rule (without `grows`) and conquered ones stand finished.
export const PARTS = ['Foundation', 'Ground floor', 'Upper floor', 'Roof', 'Garden', 'Lights']
export const ROOF = 4 // from this step on it is a real house
export const STEP_COINS = 5

const rises = (profile, topicId) => !!profile.village?.built[topicId]?.grows && !hasFlag(profile, topicId)
const lastStep = (profile, topicId) => Math.max(1, ...Object.keys(profile.village.steps?.[topicId] ?? {}).map(Number))

export function stepOf(profile, topicId) {
  const full = ROOF - 1 + growth(profile, topicId).level
  if (!rises(profile, topicId)) return full
  const last = lastStep(profile, topicId)
  return last < ROOF ? last : Math.max(last, full)
}

const addSteps = (profile, topicId, list, now) => ({
  ...profile,
  village: { ...profile.village, steps: { ...profile.village.steps, [topicId]: { ...profile.village.steps?.[topicId], ...Object.fromEntries(list.map((n) => [n, now])) } } },
})

// An activity was finished at this building.
export function raise(profile, topicId, now = Date.now()) {
  if (!rises(profile, topicId)) return profile
  const last = lastStep(profile, topicId)
  return last < ROOF ? addSteps(profile, topicId, [last + 1], now) : profile
}

// Writes down the steps that came with learned words, wherever they were learned.
export function growSteps(profile, now = Date.now()) {
  let next = profile
  for (const topicId of Object.keys(profile.village?.built ?? {})) {
    if (!rises(profile, topicId)) continue
    const last = lastStep(profile, topicId)
    const step = stepOf(profile, topicId)
    if (step > last) next = addSteps(next, topicId, Array.from({ length: step - last }, (_, i) => last + 1 + i), now)
  }
  return next
}

// ---- Two devices ----
// The wishes of the later day; of the same day the longer list, then the one that was made first.
function laterWishes(a, b) {
  if (!a || !b) return a ?? b
  if (a.day !== b.day) return a.day > b.day ? a : b
  if (a.list.length !== b.list.length) return a.list.length > b.list.length ? a : b
  const [x, y] = [a, b].map((w) => `${w.list[0]?.at}${JSON.stringify(w.list)}`)
  return x <= y ? a : b
}

// The later week; of the same week every device keeps its own count.
function mergeWeek(a, b) {
  if (!a || !b) return a ?? b
  if (a.id !== b.id) return a.id > b.id ? a : b
  const did = { ...a.did }
  for (const [device, theirs] of Object.entries(b.did)) {
    did[device] = { ...did[device] }
    for (const [what, n] of Object.entries(theirs)) did[device][what] = Math.max(did[device][what] ?? 0, n)
  }
  return { id: a.id, did }
}

// What was cleared on either device is gone; the rest of what came up stays.
function mergeWild(a, b) {
  if (!a || !b) return a ?? b
  const cleared = { ...a.cleared }
  for (const [id, n] of Object.entries(b.cleared)) cleared[id] = Math.min(cleared[id] ?? n, n)
  const grown = {}
  for (const from of [a.grown, b.grown])
    for (const [id, g] of Object.entries(from)) if (!(id in cleared) && (!grown[id] || g.x < grown[id].x || (g.x === grown[id].x && g.z < grown[id].z))) grown[id] = g
  return { seen: Math.max(a.seen, b.seen), grown, cleared }
}

export function mergeVillage(a, b) {
  if (!a || !b) return a ?? b
  // The device that knew about more of the old work is right about the gift.
  const first = b.from > a.from || (b.from === a.from && b.at < a.at) ? b : a
  const built = { ...a.built }
  for (const [id, mine] of Object.entries(b.built)) if (!built[id] || mine.price < built[id].price || (mine.price === built[id].price && mine.at < built[id].at)) built[id] = mine
  const out = { at: first.at, from: first.from, built }
  for (const field of ['friends', 'fed']) {
    if (!a[field] && !b[field]) continue
    out[field] = { ...a[field] }
    for (const [id, days] of Object.entries(b[field] ?? {})) {
      out[field][id] = { ...out[field][id] }
      for (const [day, coins] of Object.entries(days)) out[field][id][day] = Math.max(out[field][id][day] ?? 0, coins)
    }
  }
  for (const field of ['steps', 'weeks']) {
    if (!a[field] && !b[field]) continue
    out[field] = { ...a[field] }
    for (const [id, all] of Object.entries(b[field] ?? {})) {
      out[field][id] = { ...out[field][id] }
      for (const [n, at] of Object.entries(all)) out[field][id][n] = Math.min(out[field][id][n] ?? at, at)
    }
  }
  for (const field of ['gifts', 'visits']) {
    if (!a[field] && !b[field]) continue
    out[field] = { ...a[field] }
    for (const [id, v] of Object.entries(b[field] ?? {})) if (!(id in out[field]) || v < out[field][id]) out[field][id] = v
  }
  if (a.week || b.week) out.week = mergeWeek(a.week, b.week)
  if (a.wear || b.wear) {
    out.wear = { ...a.wear }
    for (const [part, w] of Object.entries(b.wear ?? {})) if (!out.wear[part] || w.at < out.wear[part].at) out.wear[part] = w
  }
  if (a.games || b.games) {
    out.games = { ...a.games }
    for (const [id, g] of Object.entries(b.games ?? {})) if (!out.games[id] || g.at < out.games[id].at) out.games[id] = g
  }
  if (a.pets || b.pets) {
    out.pets = { ...a.pets }
    for (const [id, p] of Object.entries(b.pets ?? {})) if (!out.pets[id] || p.at > out.pets[id].at || (p.at === out.pets[id].at && p.name > out.pets[id].name)) out.pets[id] = p
  }
  if (a.wild || b.wild) out.wild = mergeWild(a.wild, b.wild)
  const wishes = laterWishes(a.wishes, b.wishes)
  if (wishes) out.wishes = wishes
  if (!a.decor && !b.decor) return out
  // Everything bought on either device stays; the latest move says where it stands.
  const decor = { ...a.decor }
  for (const [id, d] of Object.entries(b.decor ?? {})) if (!decor[id] || d.moved > decor[id].moved) decor[id] = d
  return { ...out, decor }
}
