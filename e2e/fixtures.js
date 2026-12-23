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
    ...overrides,
  }
}

// Opens the game already signed in as `data`.
export async function signedIn(page, data = explorer()) {
  await page.addInitScript((p) => {
    if (sessionStorage.getItem('e2e-seeded')) return
    sessionStorage.setItem('e2e-seeded', '1')
    localStorage.setItem('word-adventure.prefs', JSON.stringify({ sound: false, deviceId: 'e2edevice1' }))
    localStorage.setItem('word-adventure.session', JSON.stringify({ id: p.id, key: 'e2e-key' }))
    localStorage.setItem('word-adventure.cache.' + p.id, JSON.stringify({ key: 'e2e-key', data: p, pending: false, isNew: true }))
  }, data)
  await page.goto('/')
}

export const shot = (page, name, testInfo) =>
  page.screenshot({ path: `e2e/screenshots/${testInfo.project.name}-${name}.png`, fullPage: true })
