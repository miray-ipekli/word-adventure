// Memory cards: find the picture and the English word that belong together. Rewards, records and
// "only discovered words" come from games.js; here are the deck, the rounds and the points.
import { pictureOf } from '../data/pictures.js'
import { confusable, MIN_WORDS, shuffle } from './games.js'

export const ROUNDS = [4, 6, 8] // pairs in each round
export const POINTS_PER_PAIR = 10
const POINTS_PER_SPARE_MOVE = 5

// Two words can share a board only if neither the words nor their pictures can be mixed up.
const clash = (a, b) => a.id === b.id || pictureOf(a) === pictureOf(b) || confusable(a, b)

function pick(words, count) {
  const out = []
  for (const w of words) {
    if (out.length >= count) break
    if (pictureOf(w) && !out.some((o) => clash(o, w))) out.push(w)
  }
  return out
}

export const canPlayMemory = (words) => pick(words, MIN_WORDS).length >= MIN_WORDS

// The rounds of a game. With few words the later rounds shrink, and a round that would not be
// bigger than the one before is left out.
export function roundSizes(words) {
  const most = pick(words, Math.max(...ROUNDS)).length
  return [...new Set(ROUNDS.map((n) => Math.min(n, most)))]
}

// One board: every word as a picture card and a word card, shuffled. Words that were not on an
// earlier board of this game (`used` holds their ids) come first.
export function deal(words, count, used = [], rng = Math.random) {
  const mixed = shuffle(words, rng)
  const fresh = [...mixed.filter((w) => !used.includes(w.id)), ...mixed.filter((w) => used.includes(w.id))]
  const chosen = pick(fresh, count)
  const cards = chosen.flatMap((word) => ['pic', 'en'].map((side) => ({ key: `${word.id}/${side}`, side, word })))
  return { pairs: chosen.length, ids: chosen.map((w) => w.id), cards: shuffle(cards, rng) }
}

// A move is two turned cards. Nobody can be perfect without luck, so three stars leave some room.
export const starsFor = (pairs, moves) => (moves <= pairs * 1.75 ? 3 : moves <= pairs * 2.5 ? 2 : 1)

export const roundBonus = (pairs, moves) => Math.max(0, pairs * 3 - moves) * POINTS_PER_SPARE_MOVE
