// The word card album. A card's shine comes straight from the word's learning step (its box), so
// nothing extra is saved: discovered = bronze, strong = silver, mastered = gold.
import { ALL_ITEMS } from '../data/topics.js'
import { MASTERED_BOX, STRONG_BOX } from './srs.js'

export const TIERS = ['bronze', 'silver', 'gold']

export function tierOf(card) {
  if (!card) return null
  if (card.box >= MASTERED_BOX) return 'gold'
  return card.box >= STRONG_BOX ? 'silver' : 'bronze'
}

// Right answers still needed for the next tier; 0 for gold.
export function toNextTier(card) {
  const tier = tierOf(card)
  if (!tier || tier === 'gold') return 0
  return (tier === 'silver' ? MASTERED_BOX : STRONG_BOX) - card.box
}

const LEVEL_ORDER = ['beginner', 'intermediate', 'advanced']

// One page per island: the explorer's own islands at their level first, then any other page they
// already have cards on (from an earlier level or island).
export function albumPages(profile) {
  const pages = new Map()
  for (const w of ALL_ITEMS) {
    const key = `${w.topic}.${w.level}`
    if (!pages.has(key)) pages.set(key, { key, topic: w.topic, level: w.level, words: [], found: 0, gold: 0 })
    const page = pages.get(key)
    const tier = tierOf(profile.cards?.[w.id])
    if (w.easy && !tier) continue // no longer taught, so it could never be found
    page.words.push({ word: w, tier })
    if (tier) page.found += 1
    if (tier === 'gold') page.gold += 1
  }
  const own = profile.topics.map((id) => pages.get(`${id}.${profile.level}`)).filter(Boolean)
  const rest = [...pages.values()]
    .filter((p) => p.found && !own.includes(p))
    .sort((a, b) => LEVEL_ORDER.indexOf(b.level) - LEVEL_ORDER.indexOf(a.level))
  return [...own, ...rest]
}

export function albumCount(pages) {
  const sum = (f) => pages.reduce((n, p) => n + f(p), 0)
  return { found: sum((p) => p.found), gold: sum((p) => p.gold), total: sum((p) => p.words.length) }
}
