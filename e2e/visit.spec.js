import { DECOR } from '../src/lib/decor.js'
import { todayKey } from '../src/lib/progress.js'
import { viewOf } from '../src/lib/visit.js'
import { card, expect, explorer, menu, openExtra, SETTLED, sign, signedIn, test } from './fixtures.js'

test.use({ launchOptions: { args: ['--ignore-gpu-blocklist', '--use-angle=d3d11'] } })

const person = (id, name, avatar) => ({ id, name, avatar, color: '#FF7EB6', level: 'beginner', rank: 1, streak: 1, createdAt: 1 })
const FAMILY = [person('e2etest001', 'Tester', '🦊'), person('defne', 'Defne', '🐼'), person('can', 'Can', '🐸')]
const out = (kind, x, z) => ({ kind, price: 0, at: 1, moved: 1, out: true, x, z, turn: 0 })
const VIEW = viewOf(
  explorer({
    avatar: '@2130400211000',
    xpLog: { a: { total: 900, days: {} } },
    village: {
      at: 1,
      from: 0,
      wild: SETTLED,
      built: { food: { at: 1, price: 0, plot: 'p1' }, music: { at: 2, price: 30, plot: 'p2' }, school: { at: 3, price: 45, plot: 'p3' } },
      games: { dive: { at: 1, price: 0 } },
      gifts: { a_1: 'star', b_1: 'star' },
      decor: { a: out('campfire', 1.6, 2.4), b: out('duck', -1.7, 3.2), c: out('bench', 2.6, 0.6) },
    },
  }),
)

// Firestore is cut off, so the test hands over what the others shared (see cloud.js).
const cloud = (page, { gifts = [] } = {}) =>
  page.addInitScript(([family, view, list]) => Object.assign(window, { __family: family, __islands: { defne: view }, __gifts: list }), [FAMILY, VIEW, gifts])
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('word-adventure.cache.e2etest001')).data)

async function answer(page, right = true) {
  await expect(page.locator('.visit-choices [aria-disabled="false"]')).toHaveCount(3)
  const pic = await page.locator('.island-card > .decor-pic').getAttribute('style')
  const [col, row] = ['--col', '--row'].map((v) => Number(pic.match(new RegExp(`${v}:\\s*(\\d+)`))[1]))
  const { en } = DECOR[row * 6 + col]
  const texts = await page.locator('.meal-choice').allTextContents()
  await page.locator('.meal-choice').nth(right ? texts.indexOf(en) : texts.findIndex((x) => x !== en)).click()
}

test('visiting an island of the family, and leaving a present after three questions', async ({ page }) => {
  await cloud(page)
  await signedIn(page)
  await openExtra(page, 'Family quest')
  const rows = card(page).locator('.visit-list li')
  await expect(rows.nth(0)).toContainText('Defne')
  await expect(rows.nth(0)).toContainText('3 buildings')
  await expect(rows.nth(1)).toContainText('Not open for visits')
  await page.getByRole('button', { name: 'Visit Defne' }).click()
  await expect(page.getByText('Island of Defne')).toBeVisible()
  await sign(page, 'campfire').click()
  await expect(card(page)).toContainText('kamp ateşi')
  await page.getByRole('button', { name: 'Close' }).click()
  await page.getByRole('button', { name: 'Bring a present' }).click()
  await answer(page, false)
  for (let i = 0; i < 3; i++) await answer(page)
  await page.getByRole('button', { name: 'cookie' }).click()
  await expect(card(page)).toContainText('Defne will be happy!')
  expect(await page.evaluate(() => window.__sent)).toEqual([{ to: 'defne', from: 'e2etest001', day: todayKey(), kind: 'cookie' }])
  await page.getByRole('button', { name: 'Back to my island' }).click()
  await expect(menu(page, 'Quests')).toBeVisible()
  expect(Object.keys((await saved(page)).village.visits)).toEqual([`defne_${todayKey()}`])
  await openExtra(page, 'Family quest')
  await page.getByRole('button', { name: 'Visit Defne' }).click()
  await expect(page.getByText('Present brought today')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Bring a present' })).toHaveCount(0)
})

test('presents of the family are shown once, and strangers cannot send any', async ({ page }) => {
  const day = todayKey()
  await cloud(page, { gifts: [{ from: 'can', day, kind: 'star' }, { from: 'defne', day, kind: 'shell' }, { from: 'nobody', day, kind: 'star' }] })
  await signedIn(page)
  await expect(card(page)).toContainText('You had visitors!')
  await expect(card(page).locator('li')).toHaveCount(2)
  await expect(card(page)).toContainText('+6')
  await page.getByRole('button', { name: 'Hooray!' }).click()
  await page.waitForTimeout(400)
  expect(Object.keys((await saved(page)).village.gifts).length).toBe(2)
  await page.reload()
  await expect(menu(page, 'Quests')).toBeVisible()
  await page.waitForTimeout(2500)
  await expect(card(page)).toHaveCount(0)
})

test('an explorer can close the island for visits', async ({ page }) => {
  await signedIn(page)
  await page.getByRole('button', { name: 'Tester: your explorer' }).click()
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByLabel('The family can visit my island').uncheck()
  await page.getByRole('button', { name: /^Save/ }).click()
  await expect.poll(async () => (await saved(page)).closed).toBe(true)
})

test('in 3D: the camera shows the other island, and comes back to the own one', async ({ page }, testInfo) => {
  test.setTimeout(120_000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await cloud(page)
  await signedIn(page, explorer({ light: 'day' }), { world: true })
  await expect(sign(page, 'Farm')).toBeVisible({ timeout: 40_000 })
  const shot = (name) => page.screenshot({ path: `e2e/screenshots/${testInfo.project.name}-visit-${name}.png` })
  await openExtra(page, 'Family quest')
  await expect(card(page)).toContainText('3 buildings')
  await shot('list')
  await page.getByRole('button', { name: 'Visit Defne' }).click()
  await expect(sign(page, 'Café')).toBeVisible()
  await expect(sign(page, 'Farm')).toHaveCount(0)
  await expect(sign(page, 'Sailor week')).toHaveCount(0)
  await page.waitForTimeout(3000)
  await shot('island')
  await page.getByRole('button', { name: 'Bring a present' }).click()
  await shot('quiz')
  for (let i = 0; i < 3; i++) await answer(page)
  await expect(page.locator('.visit-gifts')).toBeVisible()
  await shot('gifts')
  await page.getByRole('button', { name: 'flower' }).click()
  await page.getByRole('button', { name: 'Back to my island' }).click()
  await expect(sign(page, 'Farm')).toBeVisible()
  await page.waitForTimeout(2500)
  await shot('home')
  expect(errors).toEqual([])
})
