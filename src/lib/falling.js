// Falling words: how fast the crates come down. Rewards, records and the questions come from games.js.
export const LIVES = 3
export const CHOICES = 3
export const PER_SPEED = 5 // caught crates until the next speed

// Seconds from the clouds to the water at each speed. The last one stays playable: there is still
// time to read three meanings.
const FALL = [9, 7.8, 6.8, 6, 5.3, 4.7, 4.2, 3.8]

// What the n-th crate (from 1) counts for the score. A better beach brings golden crates, the best one
// also a treasure crate.
export function worthOf(n, level = 1) {
  if (level >= 3 && n % 10 === 0) return 5
  return level >= 2 && n % 5 === 0 ? 2 : 1
}

export const speedOf = (caught) => Math.min(FALL.length, 1 + Math.floor(caught / PER_SPEED))
export const fallSeconds = (caught) => FALL[speedOf(caught) - 1]
