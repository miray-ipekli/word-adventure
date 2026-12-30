// The special pieces of the wardrobe: some are bought with coins, some are earned. Everything else in
// look.js belongs to everybody. village.wear = { [part]: { at, price } } holds what the explorer owns; it is
// only added to, so an earned piece stays even when the streak that brought it is over.
import { LOOK, readLook } from './look.js'
import { hearts, HEARTS, RESIDENTS } from './residents.js'
import { bestBox } from './srs.js'
import { coinsOf, hasFlag, isBuilt, PARTS, stepOf } from './village.js'
import { TOPICS } from '../data/topics.js'

export const PRICED = { face_hearts: 30, hat_flowers: 40, shoes_slippers: 45, hat_cat: 50, top_football: 55, top_raincoat: 60, back_guitar: 80, back_balloon: 100 }

// The longest row of days with practice, whenever it was.
export function bestStreak(profile) {
  const days = [...new Set(Object.values(profile.xpLog ?? {}).flatMap((d) => Object.keys(d.days ?? {})))].map((d) => Date.parse(d) / 86400000).sort((a, b) => a - b)
  let best = 0
  let run = 0
  days.forEach((d, i) => {
    run = i && d - days[i - 1] === 1 ? run + 1 : 1
    best = Math.max(best, run)
  })
  return best
}

export const GOALS = {
  hat_straw: { need: PARTS.length, text: 'Finish the farm, step by step.', have: (p) => (isBuilt(p, 'animals') ? stepOf(p, 'animals') : 0) },
  hat_pirate: { need: 3, text: 'Play all three mini games.', have: (p) => ['dive', 'falling', 'memory'].filter((g) => p.games?.[g]?.at).length },
  back_cape: { need: 7, text: 'Practise on 7 days in a row.', have: bestStreak },
  hat_headphones: { need: 50, text: 'Learn 50 words.', have: (p) => Object.values(p.cards ?? {}).filter((c) => bestBox(c) >= 2 && c.right > 0).length },
  back_wings: { need: HEARTS, text: 'Become best friends with a resident.', have: (p) => Math.max(0, ...Object.keys(RESIDENTS).map((topic) => hearts(p, topic))) },
  hat_crown: { need: 1, text: 'Pass an exam in the castle.', have: (p) => TOPICS.filter((x) => hasFlag(p, x.id)).length },
}

const line = (part) => LOOK.find((l) => l.parts?.includes(part))
export const nameOf = (part) => line(part).names[line(part).parts.indexOf(part)]
export const isSpecial = (part) => part in PRICED || part in GOALS
export const owns = (profile, part) => !isSpecial(part) || !!profile?.village?.wear?.[part]

// The parts of a look that the explorer does not own yet.
export const missingParts = (profile, text) => {
  const look = readLook(text)
  return LOOK.filter((l) => l.parts).map((l) => l.parts[look[l.id]]).filter((part) => part && !owns(profile, part))
}

export const goalOf = (profile, part) => {
  const g = GOALS[part]
  return g && { part, text: g.text, need: g.need, have: Math.min(g.need, g.have(profile)) }
}

// The goal that is closest to being reached, or null when all are.
export function nextGoal(profile) {
  const open = Object.keys(GOALS).filter((part) => !owns(profile, part)).map((part) => goalOf(profile, part))
  return open.sort((a, b) => b.have / b.need - a.have / a.need)[0] ?? null
}

const own = (profile, parts, price, now) => ({
  ...profile,
  village: { ...profile.village, wear: { ...profile.village.wear, ...Object.fromEntries(parts.map((part) => [part, { at: now, price }])) } },
})

export function buyPiece(profile, part, now = Date.now()) {
  const price = PRICED[part]
  if (!profile.village || !price || owns(profile, part) || price > coinsOf(profile)) return profile
  return own(profile, [part], price, now)
}

export const earned = (profile) => (profile.village ? Object.keys(GOALS).filter((part) => !owns(profile, part) && GOALS[part].have(profile) >= GOALS[part].need) : [])

export function earnPieces(profile, now = Date.now()) {
  const parts = earned(profile)
  return parts.length ? own(profile, parts, 0, now) : profile
}

// Earned pieces to tell about: those of the last days that are not in `told`.
const NEWS_DAYS = 7
export const newPieces = (profile, told, now = Date.now()) =>
  Object.entries(profile.village?.wear ?? {})
    .filter(([part, w]) => part in GOALS && !told.includes(part) && now - w.at < NEWS_DAYS * 86400000)
    .map(([part]) => part)
