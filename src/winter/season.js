// The New Year look of the map: a frozen sea with a skater, an ice fisher, a snowman, a decorated
// tree and falling snow. It is temporary and switches itself off after WINTER_LAST_DAY.
//
// To turn it off early: set WINTER_ON to false.
// To remove it for good: delete the src/winter folder and tests/winter.test.js, then delete the
// lines marked "winter" in src/components/IslandMap.jsx (README has the list).
export const WINTER_ON = true
export const WINTER_LAST_DAY = { year: 2027, month: 1, day: 15 }

export function isWinter(now = new Date()) {
  const { year, month, day } = WINTER_LAST_DAY
  // midnight after the last day, in the player's own time zone
  return WINTER_ON && now < new Date(year, month - 1, day + 1)
}
