// The animals of the shop: once a day each of them eats, for three right answers, and grows up over time.
// No browser code here, so it can be tested on its own.
//
// profile.village.fed = { [decoration id]: { [day]: coins } } is only added to. How grown an animal is follows
// from the number of days, and the coins for growing up too (see village.js).
import { standing } from './decor.js'
import { FED_COINS, GROWS } from './village.js'
import { todayKey } from './progress.js'

export const FOOD = { rabbit: '🥕', duck: '🌽', cat: '🐟', dog: '🦴', pony: '🍎' }
export const BITES = 3 // right answers for one meal

export const isPet = (kind) => kind in FOOD
export const timesFed = (profile, id) => Object.keys(profile.village?.fed?.[id] ?? {}).length
// 0 baby, 1 young, 2 grown up
export const petStage = (profile, id) => GROWS.filter((g) => timesFed(profile, id) >= g.times).length
export const ateToday = (profile, id, day = todayKey()) => !!profile.village?.fed?.[id]?.[day]

// Those that stand on the island and did not eat today. Nothing bad happens to them, they just wait.
export const hungryPets = (profile, day = todayKey()) => standing(profile).filter((d) => isPet(d.kind) && !ateToday(profile, d.id, day))

export function feed(profile, id, day = todayKey()) {
  if (!hungryPets(profile, day).some((d) => d.id === id)) return profile
  const { village } = profile
  return { ...profile, village: { ...village, fed: { ...village.fed, [id]: { ...village.fed?.[id], [day]: FED_COINS } } } }
}

// What the last meal brought: { coins, grew } with `grew` true when the animal reached a new stage by it.
export function mealOf(profile, id) {
  const step = GROWS.find((g) => g.times === timesFed(profile, id))
  return { coins: FED_COINS + (step?.coins ?? 0), grew: !!step }
}

// ---- Names ----
export const NAME_MAX = 12
export const NAMES = ['Cookie', 'Pamuk', 'Sunny', 'Boncuk', 'Lucky', 'Zeytin', 'Honey', 'Fındık', 'Daisy', 'Limon', 'Biscuit', 'Karamel', 'Snowy', 'Tarçın', 'Coco', 'Minnoş']

export const petName = (profile, id) => profile.village?.pets?.[id]?.name || null
export const cleanName = (text) => [...text.replace(/\s+/g, ' ').trim()].slice(0, NAME_MAX).join('').trim()

export function namePet(profile, id, text, now = Date.now()) {
  const name = cleanName(text)
  if (!isPet(profile.village?.decor?.[id]?.kind) || !name || name === petName(profile, id)) return profile
  return { ...profile, village: { ...profile.village, pets: { ...profile.village.pets, [id]: { name, at: now } } } }
}

// A few ideas that no other animal of this explorer has; `turn` brings the next ones.
export function nameIdeas(profile, turn = 0, count = 3) {
  const used = Object.values(profile.village?.pets ?? {}).map((p) => p.name)
  const free = NAMES.filter((n) => !used.includes(n))
  return Array.from({ length: Math.min(count, free.length) }, (_, i) => free[(turn * count + i) % free.length])
}
