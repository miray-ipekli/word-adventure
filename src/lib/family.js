// The family's weekly goal: everyone on the start screen fills one bar together, 150 XP for each
// explorer who played this week (weeks start on Monday). Every week they reach it adds a piece to
// a shared collection.
//
// Each explorer's public card carries `weeks` (their XP in the last few weeks) and `wins` (the won
// weeks they know of). A won week is written down by whoever sees it first and then copied by the
// others, so it stays won even when a late joiner raises the goal or an explorer is deleted.
import { lookOf } from './look.js'
import { todayKey } from './progress.js'

export const XP_EACH = 150
const FIRST_WEEK = '2026-12-21' // the week this feature started; older weeks never count
const WEEKS_SHOWN = 2 // this week, and last week for devices that synced late
const MAX_WINS = 500

export const PIECES = [
  { icon: '🐚', name: 'Seashell' },
  { icon: '⚪', name: 'Pearl' },
  { icon: '🪙', name: 'Pirate coin' },
  { icon: '🧭', name: 'Old compass' },
  { icon: '🪸', name: 'Coral' },
  { icon: '🔭', name: 'Spyglass' },
  { icon: '💍', name: 'Golden ring' },
  { icon: '🏺', name: 'Ancient vase' },
  { icon: '⚓', name: 'Silver anchor' },
  { icon: '🔱', name: 'Trident of the sea' },
  { icon: '💎', name: 'Diamond' },
  { icon: '👑', name: 'Crown' },
]

const parse = (key) => {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d, 12) // noon, so clock changes never move the day
}
const addDays = (key, n) => {
  const d = parse(key)
  d.setDate(d.getDate() + n)
  return todayKey(d)
}

// The Monday of the week a day belongs to.
export const weekOf = (day = todayKey()) => addDays(day, -((parse(day).getDay() + 6) % 7))
export const daysLeft = (day = todayKey()) => 7 - ((parse(day).getDay() + 6) % 7)

const recentWeeks = (day) => Array.from({ length: WEEKS_SHOWN }, (_, i) => addDays(weekOf(day), -7 * i)).filter((w) => w >= FIRST_WEEK)

export function weekXp(profile, week) {
  const end = addDays(week, 7)
  let sum = 0
  for (const log of Object.values(profile.xpLog ?? {}))
    for (const [day, xp] of Object.entries(log.days ?? {})) if (day >= week && day < end) sum += xp
  return sum
}

// What an explorer shares with the others.
export function familyFields(profile, day = todayKey()) {
  return {
    weeks: Object.fromEntries(recentWeeks(day).map((w) => [w, weekXp(profile, w)])),
    wins: Object.keys(profile.wins ?? {}).sort().slice(-MAX_WINS),
  }
}

// Cards come from a database anyone can write to, so only sane numbers count.
const xpIn = (card, week) => {
  const xp = card.weeks?.[week]
  return Number.isFinite(xp) && xp > 0 ? Math.min(Math.round(xp), 100000) : 0
}

// Everyone's cards, with this explorer's own replaced by what is on this device right now.
export function familyCards(cards, profile, day = todayKey()) {
  const me = { id: profile.id, name: profile.name, avatar: lookOf(profile), color: profile.color, ...familyFields(profile, day) }
  return [me, ...cards.filter((c) => c.id !== profile.id)]
}

export function weekStatus(cards, week = weekOf()) {
  const members = cards
    .map((c) => ({ id: c.id, name: c.name, avatar: c.avatar, color: c.color, xp: xpIn(c, week) }))
    .filter((m) => m.xp > 0)
    .sort((a, b) => b.xp - a.xp)
  const total = members.reduce((sum, m) => sum + m.xp, 0)
  const goal = Math.max(1, members.length) * XP_EACH
  return { week, members, total, goal, reached: members.length > 0 && total >= goal }
}

// Every week the family has won, oldest first.
export function wonWeeks(cards, day = todayKey()) {
  const now = weekOf(day)
  const won = new Set(recentWeeks(day).filter((w) => weekStatus(cards, w).reached))
  for (const c of cards)
    for (const w of Array.isArray(c.wins) ? c.wins : [])
      if (/^\d{4}-\d{2}-\d{2}$/.test(w) && w >= FIRST_WEEK && w <= now && weekOf(w) === w) won.add(w)
  return [...won].sort()
}

// Won weeks this explorer has not written down yet, and the ones recent enough to celebrate.
export function newWins(profile, cards, day = todayKey()) {
  const add = wonWeeks(cards, day).filter((w) => !profile.wins?.[w])
  const recent = recentWeeks(day)
  return { add, celebrate: add.filter((w) => recent.includes(w)) }
}

export const recordWins = (profile, weeks, now = Date.now()) => ({
  ...profile,
  wins: { ...Object.fromEntries(weeks.map((w) => [w, now])), ...profile.wins },
})

// The collection after `count` won weeks: each piece with how many times it was found.
export function collection(count) {
  return PIECES.map((p, i) => ({ ...p, found: Math.floor(count / PIECES.length) + (i < count % PIECES.length ? 1 : 0) }))
}
export const pieceOf = (count) => (count > 0 ? PIECES[(count - 1) % PIECES.length] : null)
