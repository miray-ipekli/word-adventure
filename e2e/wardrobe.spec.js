import { card, expect, explorer, menu, signedIn, test, SETTLED } from './fixtures.js'

test.use({ launchOptions: { args: ['--ignore-gpu-blocklist', '--use-angle=d3d11'] } })

const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('word-adventure.cache.e2etest001')).data)
const LOOK = '@2214221316240'
const rich = (xp, more = {}) => {
  const p = explorer({ avatar: LOOK, xpLog: { d0: { total: xp, days: {} } }, ...more })
  return { ...p, village: { at: 1, from: 0, wild: SETTLED, built: { animals: { at: 2, price: 0, plot: 'p1', grows: true } }, steps: { animals: { 2: 1, 3: 1 } } } }
}
const wardrobe = async (page) => {
  await page.locator('.island-who').click()
  await card(page).getByRole('button', { name: 'My character' }).click()
  await card(page).getByRole('tab', { name: 'Extras' }).click()
}

test('a piece can be tried on, bought once and worn', async ({ page }) => {
  await signedIn(page, rich(2000))
  await wardrobe(page)
  const purse = async () => Number((await page.locator('.island-purse').innerText()).match(/\d+/)[0])
  const before = await purse()
  await card(page).getByRole('radio', { name: 'Flower crown' }).click()
  await expect(card(page).getByRole('button', { name: 'Save' })).toHaveCount(0)
  await card(page).getByRole('button', { name: /Buy: Flower crown/ }).click()
  await expect.poll(purse).toBe(before - 40)
  await card(page).getByRole('button', { name: 'Save' }).click()
  const p = await saved(page)
  expect(p.village.wear.hat_flowers.price).toBe(40)
  expect(p.avatar[11]).toBe('9')
})

test('without enough coins, and with an open goal, the wardrobe says what is left', async ({ page }) => {
  await signedIn(page, rich(0))
  await wardrobe(page)
  await card(page).getByRole('radio', { name: 'Balloon' }).click()
  await expect(card(page).getByRole('button', { name: /Buy: Balloon/ })).toBeDisabled()
  await expect(card(page)).toContainText(/\d+ more coins and it is yours/)
  await card(page).getByRole('radio', { name: 'Nothing' }).last().click()
  await card(page).getByRole('radio', { name: 'Straw hat' }).click()
  await expect(card(page)).toContainText('Finish the farm, step by step. (3/6)')
  await page.getByRole('button', { name: 'Close' }).click()
  await menu(page, 'Quests').click()
  await expect(card(page)).toContainText('New clothes: Straw hat')
})

test('in 3D: an earned crown is announced, tried on and kept', async ({ page }, testInfo) => {
  test.setTimeout(120_000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const picture = (name) => page.screenshot({ path: `e2e/screenshots/${testInfo.project.name}-wear-${name}.png` })
  await signedIn(page, rich(300, { lang: 'tr', islands: { 'beginner:food': { examPassedAt: 5 } } }), { world: true })
  const news = page.locator('.island-news')
  await expect(news).toContainText('Senin için yeni: Taç', { timeout: 50_000 })
  // leaving at that moment does not lose the news
  await page.reload()
  await expect(news).toContainText('Senin için yeni: Taç', { timeout: 50_000 })
  await expect(news.getByRole('button')).toHaveCount(1)
  await page.waitForTimeout(2500)
  await picture('news')
  await news.getByRole('button', { name: 'Dene' }).click()
  await expect(card(page).locator('.wardrobe-part.is-on').first()).toBeVisible()
  await expect(card(page).locator('.wardrobe-part img')).toHaveCount(17, { timeout: 30_000 })
  await page.waitForTimeout(1200)
  await picture('crown')
  await card(page).getByRole('radio', { name: 'Kelebek kanatları' }).click()
  await page.waitForTimeout(1500)
  await picture('wings')
  await card(page).getByRole('radio', { name: 'Hiçbir şey' }).last().click()
  await card(page).getByRole('button', { name: 'Kaydet' }).click()
  const p = await saved(page)
  expect(p.village.wear.hat_crown.price).toBe(0)
  expect(p.avatar[11]).toBe('6')
  await expect(news).toHaveCount(0)
  expect(errors).toEqual([])
})
