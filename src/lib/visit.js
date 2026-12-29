// Visiting the islands of the family. No browser code here, so it can be tested on its own.
//
// islands/{id} in the cloud holds `view`: how the island looks, and nothing else. Words, names of animals and the
// PIN stay in the private progress. Anyone can write to that database, so a view is checked piece by piece before
// it is drawn. Presents are picked from PRESENTS; nobody can send a text.
//
// profile.village.gifts  = { [from_day]: present }  what others brought; each one is a heart and GIFT_COINS
// profile.village.visits = { [to_day]: when }       where this explorer brought one; each pays VISIT_COINS
import { BUILDINGS } from '../island/buildings.js'
import { DECOR, DECOR_MAX, decorKind, standing } from './decor.js'
import { shuffle } from './games.js'
import { isLook, lookOf } from './look.js'
import { mascotStage, STAGES, strongCount } from './mascot.js'
import { petStage } from './pets.js'
import { levelOf, TOP_LEVEL } from './places.js'
import { todayKey } from './progress.js'
import { hasFlag, layout, openRegions, PARTS, REGIONS, ROOF, stepOf } from './village.js'

export const PRESENTS = [
  { id: 'flower', icon: '🌷', en: 'flower', tr: 'çiçek' },
  { id: 'cookie', icon: '🍪', en: 'cookie', tr: 'kurabiye' },
  { id: 'heart', icon: '💛', en: 'heart', tr: 'kalp' },
  { id: 'star', icon: '⭐', en: 'star', tr: 'yıldız' },
  { id: 'balloon', icon: '🎈', en: 'balloon', tr: 'balon' },
  { id: 'shell', icon: '🐚', en: 'seashell', tr: 'deniz kabuğu' },
]
export const presentOf = (id) => PRESENTS.find((p) => p.id === id)
export const heartsOf = (profile) => Object.keys(profile.village?.gifts ?? {}).length

const GAMES = ['dive', 'falling', 'memory']

// ---- What the others see ----
export function viewOf(profile) {
  const places = layout(profile)
  return {
    look: lookOf(profile) ?? '',
    pip: mascotStage(strongCount(profile)).id,
    hearts: heartsOf(profile),
    open: openRegions(profile),
    plots: Object.entries(places).map(([id, topic]) => ({ id, topic, stage: stepOf(profile, topic), flag: hasFlag(profile, topic) })),
    games: Object.fromEntries(GAMES.map((g) => [g, levelOf(profile, g)])),
    decor: standing(profile).map(({ id, kind, x, z, turn }) => ({ kind, x, z, turn, stage: petStage(profile, id) })),
  }
}

const list = (v) => (Array.isArray(v) ? v : [])
const whole = (v, min, max) => (Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : min)

// The view as it may be drawn, whatever the database says; null when there is none.
export function readView(raw) {
  if (!raw || typeof raw !== 'object') return null
  const regions = REGIONS.filter((r) => r.id === 'first' || list(raw.open).includes(r.id))
  const allowed = new Set(regions.flatMap((r) => r.plots))
  const plots = {}
  for (const p of list(raw.plots)) if (p && allowed.has(p.id) && Object.hasOwn(BUILDINGS, p.topic) && !plots[p.id]) plots[p.id] = { id: p.id, topic: p.topic, stage: whole(p.stage, 1, PARTS.length), flag: p.flag === true }
  return {
    look: isLook(raw.look) && /^@[0-9a-z]{1,15}$/.test(raw.look) ? raw.look : null,
    pip: STAGES.some((s) => s.id === raw.pip) ? raw.pip : STAGES[0].id,
    hearts: whole(raw.hearts, 0, 99999),
    open: regions.map((r) => r.id),
    plots,
    games: Object.fromEntries(GAMES.map((g) => [g, whole(raw.games?.[g], 0, TOP_LEVEL)])),
    decor: list(raw.decor)
      .filter((d) => d && decorKind(d.kind) && [d.x, d.z, d.turn].every((n) => Number.isFinite(n) && Math.abs(n) < 40))
      .slice(0, DECOR_MAX)
      .map((d, i) => ({ id: `g${i}`, kind: d.kind, x: d.x, z: d.z, turn: d.turn, stage: whole(d.stage, 0, 2) })),
  }
}
export const levelAt = (stage) => Math.max(1, stage - ROOF + 1)

// ---- The three questions of a visit: a picture of something on this island, and three English names ----
export const QUESTIONS = 3
const last = (en) => en.split(' ').at(-1)
export function visitQuestions(view, rng = Math.random) {
  const here = [...new Set(view.decor.map((d) => d.kind))].map(decorKind)
  const others = DECOR.filter((d) => !here.includes(d))
  const asked = [...shuffle(here, rng), ...shuffle(others, rng)].slice(0, QUESTIONS)
  return asked.map((word) => {
    const wrong = shuffle(DECOR, rng).filter((d) => last(d.en) !== last(word.en))
    const options = [word]
    for (const d of wrong) if (options.length < 3 && options.every((o) => last(o.en) !== last(d.en))) options.push(d)
    return { word, options: shuffle(options, rng) }
  })
}

// ---- Presents ----
export const giftId = (from, day = todayKey()) => `${from}_${day}`
export const wentTo = (profile, id, day = todayKey()) => !!profile.village?.visits?.[giftId(id, day)]
export function visited(profile, id, day = todayKey(), now = Date.now()) {
  if (!profile.village || id === profile.id || wentTo(profile, id, day)) return profile
  return { ...profile, village: { ...profile.village, visits: { ...profile.village.visits, [giftId(id, day)]: now } } }
}

const DAY = 24 * 60 * 60 * 1000
const KEPT = 60 // days a present may wait
// The presents that count: from an explorer of the family (`ids`), one for each of them on a day.
export function newGifts(profile, docs, ids, now = Date.now()) {
  const seen = new Set(Object.keys(profile.village?.gifts ?? {}))
  return docs.filter(({ from, day, kind }) => {
    if (typeof from !== 'string' || typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false
    const age = (now - Date.parse(`${day}T12:00:00Z`)) / DAY
    const id = giftId(from, day)
    if (from === profile.id || !ids.includes(from) || !presentOf(kind) || !(age > -2 && age < KEPT) || seen.has(id)) return false
    seen.add(id)
    return true
  })
}
export function receive(profile, gifts) {
  if (!profile.village || !gifts.length) return profile
  return { ...profile, village: { ...profile.village, gifts: { ...Object.fromEntries(gifts.map((g) => [giftId(g.from, g.day), g.kind])), ...profile.village.gifts } } }
}
