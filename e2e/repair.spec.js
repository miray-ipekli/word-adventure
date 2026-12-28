import { card, expect, explorer, SETTLED, sign, signedIn, test } from './fixtures.js'

test.use({ launchOptions: { args: ['--ignore-gpu-blocklist', '--use-angle=d3d11'] } })

const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('word-adventure.cache.e2etest001')).data)
const village = { at: 1, from: 0, wild: SETTLED, built: { animals: { at: 2, price: 0, plot: 'p1' } } }
const coins = (n) => ({ xpLog: { old: { total: n * 5, days: {} } } })

test('a broken place is repaired once and then opens the game', async ({ page }) => {
  await signedIn(page, explorer({ village, ...coins(30) }))
  await sign(page, 'Dive').click()
  await expect(card(page)).toContainText('The pier is broken.')
  await expect(card(page).getByRole('button', { name: /^Repair it:/ })).toBeDisabled()
  await expect(card(page)).toContainText('Still missing: 20')
  await page.getByRole('button', { name: 'Close' }).click()
  await sign(page, 'Crates').click()
  await card(page).getByRole('button', { name: /^Repair it:/ }).click()
  await expect(card(page)).toContainText('Good as new!')
  await expect(page.locator('.island-purse')).toHaveText(/^5/)
  await expect.poll(async () => (await saved(page)).village.games).toMatchObject({ falling: { price: 25 } })
  await card(page).getByRole('button', { name: 'Play now' }).click()
  await expect(card(page)).toContainText('Not enough words yet') // this explorer has not learned any
})

test('in 3D: the pier is repaired, and the winter shelf sells a snowman', async ({ page }, testInfo) => {
  test.setTimeout(120_000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.setFixedTime(new Date('2027-01-05T12:00:00'))
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await signedIn(page, explorer({ village, ...coins(100) }), { world: true })
  await sign(page, 'Dive').evaluate((b) => b.click(), null, { timeout: 40_000 })
  await card(page).getByRole('button', { name: /^Repair it:/ }).click()
  await expect(card(page)).toContainText('Good as new!')
  await page.waitForTimeout(500)
  await page.screenshot({ path: `e2e/screenshots/${testInfo.project.name}-repaired.png` })
  await page.getByRole('button', { name: 'Close' }).click()
  await page.locator('.island-menu').getByRole('button', { name: 'Decorate' }).click()
  await page.getByRole('button', { name: 'Winter', exact: true }).click()
  await card(page).getByRole('button', { name: /^snowman/ }).click()
  await page.getByRole('button', { name: 'Put it here' }).click()
  await expect(card(page)).toContainText('Looks great!')
  await expect.poll(async () => Object.values((await saved(page)).village.decor ?? {})[0]).toMatchObject({ kind: 'snowman', price: 25 })
  expect(errors).toEqual([])
})
