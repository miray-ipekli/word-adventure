// The special week: a trading boat comes to the island with a theme, three small tasks and something for the
// island that is only given in that week. The themes go round, so whoever missed one gets another chance.
// No browser code here, so it can be tested on its own.
//
// profile.village.week  = { id, did: { [deviceId]: { session, scene, game, right } } }  only the latest week, id is its Monday
// profile.village.weeks = { [id]: { [task]: when } }  the finished tasks; only added to, and each one pays TASK_COINS
import { WEEKLY } from './decor.js'
import { weekOf } from './family.js'
import { todayKey } from './progress.js'

const FIRST = '2026-12-28' // the week of the first theme
const WEEK_MS = 7 * 24 * 60 * 60 * 1000

// Every task can be done by everybody: a session is a lesson or a review, a scene is a story or a role-play.
export const THEMES = [
  { id: 'sailors', name: 'Sailor week', color: '#2f7fd1', tasks: { days: 3, game: 3, session: 3 } },
  { id: 'garden', name: 'Garden week', color: '#46a857', tasks: { days: 4, session: 5, scene: 1 } },
  { id: 'pirates', name: 'Pirate week', color: '#39415c', tasks: { days: 3, right: 40, scene: 2 } },
  { id: 'animals', name: 'Animal week', color: '#d98a3d', tasks: { days: 4, game: 4, session: 3 } },
  { id: 'music', name: 'Music week', color: '#d6507f', tasks: { days: 3, scene: 3, session: 4 } },
  { id: 'space', name: 'Space week', color: '#6b55c9', tasks: { days: 4, right: 50, session: 4 } },
  { id: 'sweets', name: 'Sweet week', color: '#f08bb0', tasks: { days: 3, game: 5, scene: 2 } },
  { id: 'knights', name: 'Knight week', color: '#c44536', tasks: { days: 4, session: 6, game: 2 } },
]

const ms = (id) => Date.parse(`${id}T00:00:00Z`)
export function themeOf(id) {
  const n = Math.round((ms(id) - ms(FIRST)) / WEEK_MS)
  return THEMES[((n % THEMES.length) + THEMES.length) % THEMES.length]
}
export const prizeOf = (theme) => WEEKLY.find((d) => d.week === theme.id)

const sumOf = (profile, id, what) => {
  const { week } = profile.village ?? {}
  return week?.id === id ? Object.values(week.did).reduce((sum, d) => sum + (d[what] ?? 0), 0) : 0
}
function daysIn(profile, id) {
  const days = new Set()
  for (const log of Object.values(profile.xpLog ?? {})) for (const [day, xp] of Object.entries(log.days ?? {})) if (xp > 0 && weekOf(day) === id) days.add(day)
  return days.size
}

// The week as the card shows it: { id, theme, prize, tasks: [{ what, goal, n, done }], won }.
export function weekState(profile, day = todayKey(), id = weekOf(day)) {
  const theme = themeOf(id)
  const paid = profile.village?.weeks?.[id] ?? {}
  const tasks = Object.entries(theme.tasks).map(([what, goal]) => {
    const n = what === 'days' ? daysIn(profile, id) : sumOf(profile, id, what)
    return { what, goal, n: what in paid ? goal : Math.min(goal, n), done: what in paid || n >= goal }
  })
  return { id, theme, prize: prizeOf(theme), tasks, won: tasks.every((x) => x.done) }
}

// Something was finished: did(profile, { game: 1, right: 12 }, deviceId).
export function did(profile, what, deviceId, day = todayKey()) {
  if (!profile.village) return profile
  const id = weekOf(day)
  const last = profile.village.week
  if (last && last.id > id) return profile // the clock of this device is behind
  const all = last?.id === id ? last.did : {}
  const mine = { ...all[deviceId] }
  for (const [k, n] of Object.entries(what)) if (n > 0) mine[k] = (mine[k] ?? 0) + n
  return { ...profile, village: { ...profile.village, week: { id, did: { ...all, [deviceId]: mine } } } }
}

// Writes down what was finished and puts the present of a full week into the storage. A week that ended before
// anybody looked still counts. Returns { profile, tasks: how many are new, won: the id of a week that is full now }.
export function settleWeek(profile, { day = todayKey(), now = Date.now() } = {}) {
  let next = profile
  let count = 0
  let won = null
  if (!profile.village) return { profile, tasks: 0, won }
  for (const id of new Set([profile.village.week?.id ?? weekOf(day), weekOf(day)])) {
    const { tasks, prize, won: full } = weekState(profile, day, id)
    const paid = profile.village.weeks?.[id] ?? {}
    const fresh = tasks.filter((x) => x.done && !(x.what in paid))
    if (!fresh.length) continue
    count += fresh.length
    const village = { ...next.village, weeks: { ...next.village.weeks, [id]: { ...paid, ...Object.fromEntries(fresh.map((x) => [x.what, now])) } } }
    if (full) {
      won = id
      // Its time is the Monday of the week, so a second device that gives the same present does not take it
      // off the island again.
      if (!village.decor?.[`week-${id}`]) village.decor = { ...village.decor, [`week-${id}`]: { kind: prize.id, price: 0, at: ms(id), x: 0, z: 0, turn: 0, out: false, moved: ms(id) } }
    }
    next = { ...next, village }
  }
  return { profile: next, tasks: count, won }
}

// The themes whose present this explorer has.
export const wonThemes = (profile) => new Set(Object.values(profile.village?.decor ?? {}).map((d) => WEEKLY.find((w) => w.id === d.kind)?.week).filter(Boolean))
