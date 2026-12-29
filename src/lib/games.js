// Rules shared by the mini games. They only use words the explorer has already discovered, never
// move a word's box, and give XP for the first few games of the day; after that only the record counts.
import { awardXp, todayKey } from './progress.js'
import { norm, wordIndex } from './srs.js'

export const REWARDED_PER_DAY = 3
export const MIN_WORDS = 4
const XP_PER_RIGHT = 2
const MAX_XP = 30

// ---- Treasure dive ----
export const AIR = 60 // seconds of air at the start
export const AIR_LOSS = 3 // seconds lost with a wrong bubble

// A better pier: the sea is deeper, every right bubble takes Pip further down (`step` meters), and there is
// something to find on the way. The seabed is always about as many right answers away.
export const DIVES = {
  1: { step: 5, meters: 120, finds: [] },
  2: { step: 8, meters: 180, finds: [{ id: 'wreck', at: 80, worth: 10 }] },
  3: { step: 12, meters: 270, finds: [{ id: 'wreck', at: 84, worth: 10 }, { id: 'pearl', at: 156, worth: 20 }] },
}
// What Pip reaches with this right answer, or undefined.
export const foundAt = (level, right) => DIVES[level].finds.find((f) => right * DIVES[level].step >= f.at && (right - 1) * DIVES[level].step < f.at)

// Treasure for a right answer: more from the 3rd and the 6th in a row.
export const treasureFor = (combo) => (combo >= 6 ? 3 : combo >= 3 ? 2 : 1)

export function shuffle(list, rng) {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// Two words are confusable when either side matches, also in part: "ev, yuva" and "ev".
const senses = (s) => s.split(/[,;/]/).map(norm).filter(Boolean)
export function confusable(a, b) {
  const overlap = (x, y) => senses(x).some((s) => senses(y).includes(s))
  return overlap(a.en, b.en) || overlap(a.tr, b.tr)
}

function pickDistinct(list, chosen, count) {
  const out = [...chosen]
  for (const w of list) {
    if (out.length >= count) break
    if (out.every((o) => o.id !== w.id && !confusable(o, w))) out.push(w)
  }
  return out
}

// Every single word (no phrases) the explorer has met, at any level.
export function gameWords(profile) {
  const index = wordIndex(profile)
  return Object.keys(profile.cards ?? {})
    .map((id) => index.get(id))
    .filter((w) => w?.kind === 'word' && w.en && w.tr)
}

export const canPlay = (words) => pickDistinct(words, [], MIN_WORDS).length >= MIN_WORDS

// One question: the word, its answers to pick from (`count`), and which language is asked. `recent` holds the ids of
// the last words, so the same one does not come straight back; `again` asks for one word on purpose.
export function nextRound(words, { recent = [], again = null, bothWays = true, count = 4 } = {}, rng = Math.random) {
  const avoid = recent.slice(-Math.min(6, words.length - 1))
  const word = again ?? shuffle(words.filter((w) => !avoid.includes(w.id)), rng)[0]
  const options = shuffle(pickDistinct(shuffle(words, rng), [word], count), rng)
  const from = bothWays && rng() < 0.5 ? 'tr' : 'en'
  return { word, options, from, to: from === 'en' ? 'tr' : 'en' }
}

// ---- Rewards and records ----
// profile.games[id] = { best, at, plays: { [deviceId]: { day, n } } }; plays only remembers the last day,
// `at` is the last time the game was played with at least one right answer.
export function rewardsLeft(profile, day = todayKey()) {
  let used = 0
  for (const game of Object.values(profile.games ?? {}))
    for (const p of Object.values(game.plays ?? {})) if (p.day === day) used += p.n
  return Math.max(0, REWARDED_PER_DAY - used)
}

export const bestOf = (profile, id) => profile.games?.[id]?.best ?? 0

// What a finished game is worth. A game without a single right answer does not use up a reward.
export function gameXp(profile, right, day = todayKey()) {
  return right > 0 && rewardsLeft(profile, day) > 0 ? Math.min(MAX_XP, right * XP_PER_RIGHT) : 0
}

export function finishGame(profile, id, { score, right }, deviceId, day = todayKey(), now = Date.now()) {
  const xp = gameXp(profile, right, day)
  const game = profile.games?.[id] ?? {}
  const mine = game.plays?.[deviceId]
  const plays = xp ? { ...game.plays, [deviceId]: { day, n: (mine?.day === day ? mine.n : 0) + 1 } } : (game.plays ?? {})
  const next = { ...profile, games: { ...profile.games, [id]: { best: Math.max(game.best ?? 0, score), plays, ...(right > 0 ? { at: now } : game.at ? { at: game.at } : {}) } } }
  return xp ? awardXp(next, xp, deviceId, day) : next
}
