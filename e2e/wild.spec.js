import { firstWild, WILD_HOURS } from '../src/island/wild.js'
import { card, expect, explorer, menu, SETTLED, shot, signedIn, test } from './fixtures.js'

// Clearing the island needs the real 3D island.
test.use({ launchOptions: { args: ['--ignore-gpu-blocklist', '--use-angle=d3d11'] } })

const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('word-adventure.cache.e2etest001')).data)
const purse = (page) => page.locator('.island-purse')
const coins = async (page) => parseInt(await purse(page).innerText())
const xp = (n) => ({ xpLog: { old: { total: n * 5, days: {} } } })
const village = (wild) => ({ at: 1, from: 0, built: { animals: { at: 2, price: 0, plot: 'p1' } }, ...(wild ? { wild } : {}) })

test('a storm makes an older island wild; a place is cleared for coins and stays clear', async ({ page }, testInfo) => {
  test.setTimeout(120_000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await signedIn(page, explorer({ ...xp(100), village: village() }), { world: true })
  await expect(card(page)).toContainText('What a storm!', { timeout: 40_000 })
  await card(page).getByRole('button', { name: 'Start' }).click()
  const before = await coins(page)
  await menu(page, 'Quests').click()
  await expect(card(page)).toContainText(/\d+ wild things take up room/)
  await card(page).getByRole('button', { name: 'Show me' }).click()
  const go = card(page).getByRole('button', { name: /^Clear it:/ })
  const price = parseInt((await go.innerText()).replace(/\D+/, ''))
  await page.waitForTimeout(500)
  await shot(page, 'wild-card', testInfo)
  await go.click()
  await expect(page.locator('.island-news')).toContainText('Cleared:')
  await expect(card(page)).toHaveCount(0)
  await expect.poll(async () => Object.keys((await saved(page)).village.wild.cleared).length).toBe(1)
  const [net] = Object.values((await saved(page)).village.wild.cleared)
  expect(net).toBeLessThanOrEqual(price)
  expect(await coins(page)).toBe(before - net)
  await page.reload()
  await expect(menu(page, 'Decorate')).toBeVisible({ timeout: 40_000 })
  await expect(card(page)).toHaveCount(0) // the storm is told once
  expect(await coins(page)).toBe(before - net)
})

test('without coins the card leads to the quests', async ({ page }) => {
  test.setTimeout(90_000)
  await signedIn(page, explorer(), { world: true })
  await menu(page, 'Quests').click({ timeout: 40_000 })
  await card(page).getByRole('button', { name: 'Show me' }).click()
  await expect(card(page).getByRole('button', { name: /^Clear it:/ })).toBeDisabled()
  await expect(card(page)).toContainText('Still missing:')
  await card(page).getByRole('button', { name: 'Earn coins' }).click()
  await expect(card(page)).toContainText("Today's quests")
})

test('after 8 hours two new things grow on a cleared island', async ({ page }) => {
  test.setTimeout(90_000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const seen = Math.floor(Date.now() / (WILD_HOURS * 3600e3)) - 1
  const cleared = Object.fromEntries(firstWild().map((w) => [w.id, 0]))
  await signedIn(page, explorer({ ...xp(100), village: village({ seen, grown: {}, cleared }) }), { world: true })
  await expect(page.locator('.island-news')).toContainText('2 new things grow wild on your island.', { timeout: 40_000 })
  await menu(page, 'Quests').click()
  await expect(card(page)).toContainText('2 wild things take up room.')
})

test('a tap on something wild opens its card', async ({ page }) => {
  test.setTimeout(90_000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  // only one big rock on the lawn is left
  const rock = firstWild().find((w) => w.kind === 'boulder' && Math.hypot(w.x, w.z) < 8)
  const cleared = Object.fromEntries(firstWild().filter((w) => w !== rock).map((w) => [w.id, 0]))
  await signedIn(page, explorer({ ...xp(100), village: village({ ...SETTLED, cleared }) }), { world: true })
  await menu(page, 'Quests').click({ timeout: 40_000 })
  await card(page).getByRole('button', { name: 'Show me' }).click()
  await page.getByRole('button', { name: 'Close' }).click()
  // the camera looks at it now; on a slow computer it may not have arrived at the first tap
  const { width, height } = page.viewportSize()
  await expect(async () => {
    await page.mouse.click(width / 2, height * (width > height ? 0.385 : 0.42))
    await expect(card(page).getByRole('button', { name: /^Clear it:/ })).toBeVisible({ timeout: 2000 })
  }).toPass({ timeout: 20_000 })
})
