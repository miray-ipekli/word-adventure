// The places of the mini games. They are broken when an explorer comes to the island, and are repaired for
// coins. No browser code here, so it can be tested on its own.
//
// A place can be improved twice; what that brings is up to the game (games.js, falling.js, memory.js).
//
// profile.village.games = { [game]: { at, price }, [game + level]: { at, price } } is only added to.
import { coinsOf, layout } from './village.js'

// The cards need no repair: the table is free with the first building.
export const REPAIRS = { falling: 25, dive: 50 }

// A game that was played before stays open.
export const isRepaired = (profile, game) => !!profile.village?.games?.[game] || !!profile.games?.[game] || (!REPAIRS[game] && Object.keys(layout(profile)).length > 0)

export const TOP_LEVEL = 3
export const UPGRADES = { 2: 80, 3: 160 }

// 0 while the place is broken.
export function levelOf(profile, game) {
  if (!isRepaired(profile, game)) return 0
  let level = 1
  while (profile.village?.games?.[game + (level + 1)]) level++
  return level
}

export function improve(profile, game, now = Date.now()) {
  const level = levelOf(profile, game)
  const price = UPGRADES[level + 1]
  if (!profile.village || !level || !price || price > coinsOf(profile)) return profile
  return { ...profile, village: { ...profile.village, games: { ...profile.village.games, [game + (level + 1)]: { at: now, price } } } }
}

export function repair(profile, game, now = Date.now()) {
  const price = REPAIRS[game]
  if (!profile.village || !price || isRepaired(profile, game) || price > coinsOf(profile)) return profile
  return { ...profile, village: { ...profile.village, games: { ...profile.village.games, [game]: { at: now, price } } } }
}
