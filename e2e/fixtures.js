import { test as base, expect } from '@playwright/test'

// Every test runs with Firestore cut off, reads included, so nothing can reach the live database.
// The game is offline-first: it starts on the start screen's "offline" message, and an explorer
// seeded into localStorage plays entirely on this device.
const FIRESTORE = /firestore\.googleapis\.com/

export const test = base.extend({
  context: async ({ context }, use) => {
    const leaked = []
    await context.route(FIRESTORE, (route) => route.abort('blockedbyclient'))
    context.on('requestfinished', (req) => {
      if (FIRESTORE.test(req.url())) leaked.push(req.url())
    })
    await use(context)
    expect(leaked, 'a Firestore request got through').toEqual([])
  },
})

export { expect }

// The storm that made the island wild is over, and nothing new comes up during a test.
export const SETTLED = { seen: 9e5, grown: {}, cleared: {} }

// The places of the mini games are open.
export const REPAIRED = { falling: { at: 1, price: 0 }, dive: { at: 1, price: 0 } }

// An explorer that lives only in this browser. `overrides` changes any progress field.
export function explorer(overrides = {}) {
  const now = Date.now()
  return {
    id: 'e2etest001',
    name: 'Tester',
    avatar: '🦊',
    color: '#4FA3F7',
    level: 'beginner',
    topics: ['animals', 'food', 'daily', 'nature', 'feelings'],
    lang: 'en',
    dailyGoal: 50,
    micOn: false,
    settingsAt: now,
    cards: {},
    custom: [],
    removed: {},
    xpLog: {},
    islands: {},
    openIslands: { beginner: 1 },
    starred: {},
    createdAt: now,
    // one building, so the island opens without the welcome
    village: { at: now, from: 0, built: { animals: { at: now, price: 0, plot: 'p1' } }, wild: SETTLED, games: REPAIRED },
    ...overrides,
  }
}

// Opens the game already signed in as `data`. Most tests use the plain island: the same game without
// 3D, which every test computer draws at once. `world: true` opens the real 3D island.
export async function signedIn(page, data = explorer(), { world = false } = {}) {
  if (!world)
    await page.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
        return /webgl/.test(kind) ? null : get.call(this, kind, ...rest)
      }
    })
  await page.addInitScript((p) => {
    if (sessionStorage.getItem('e2e-seeded')) return
    sessionStorage.setItem('e2e-seeded', '1')
    localStorage.setItem('word-adventure.prefs', JSON.stringify({ sound: false, deviceId: 'e2edevice1' }))
    localStorage.setItem('word-adventure.session', JSON.stringify({ id: p.id, key: 'e2e-key' }))
    localStorage.setItem('word-adventure.cache.' + p.id, JSON.stringify({ key: 'e2e-key', data: p, pending: false, isNew: true }))
  }, data)
  await page.goto('/')
}

// A sign on the island (a building, the castle, a game).
export const sign = (page, name) => page.locator('.plot-sign', { hasText: name }).first()
export const menu = (page, name) => page.locator('.island-menu').getByRole('button', { name })

// The card album, speaking and the family quest: on a phone they are behind "More".
export async function openExtra(page, name) {
  const more = menu(page, 'More')
  await expect(menu(page, 'My words')).toBeVisible()
  if (!(await more.isVisible())) return menu(page, name).click()
  await more.click()
  await card(page).getByRole('button', { name }).click()
}
export const card = (page) => page.locator('.island-card')

// Starts a session from the quest card: 'Review 1 word', …
export async function quest(page, name) {
  await menu(page, 'Quests').click()
  await card(page).getByRole('button', { name }).click()
}

export const shot = (page, name, testInfo) =>
  page.screenshot({ path: `e2e/screenshots/${testInfo.project.name}-${name}.png`, fullPage: true })
