// The places of the mini games. They are broken when an explorer comes to the island, and are repaired for
// coins. No browser code here, so it can be tested on its own.
//
// profile.village.games = { [game]: { at, price } } is only added to.
import { coinsOf, layout } from './village.js'

// The cards need no repair: the table is free with the first building.
export const REPAIRS = { falling: 25, dive: 50 }

// A game that was played before stays open.
export const isRepaired = (profile, game) => !!profile.village?.games?.[game] || !!profile.games?.[game] || (!REPAIRS[game] && Object.keys(layout(profile)).length > 0)

export function repair(profile, game, now = Date.now()) {
  const price = REPAIRS[game]
  if (!profile.village || !price || isRepaired(profile, game) || price > coinsOf(profile)) return profile
  return { ...profile, village: { ...profile.village, games: { ...profile.village.games, [game]: { at: now, price } } } }
}
