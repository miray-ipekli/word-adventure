// The New Year look of the island: snow on the ground and in the air, and winter things in the shop. It is temporary and switches itself off after WINTER_LAST_DAY.
//
// To turn it off early: set WINTER_ON to false.
// To remove it for good: delete src/winter, src/island/Winter.jsx and tests/winter.test.js, then the
// isWinter lines in src/island and src/lib/decor.js (what explorers bought stays).
export const WINTER_ON = true
export const WINTER_LAST_DAY = { year: 2027, month: 1, day: 15 }

export function isWinter(now = new Date()) {
  const { year, month, day } = WINTER_LAST_DAY
  // midnight after the last day, in the player's own time zone
  return WINTER_ON && now < new Date(year, month - 1, day + 1)
}
