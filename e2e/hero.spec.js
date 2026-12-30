import { card, expect, explorer, menu, sign, signedIn, test } from './fixtures.js'

test.use({ launchOptions: { args: ['--ignore-gpu-blocklist', '--use-angle=d3d11'] } })

const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('word-adventure.cache.e2etest001')).data)
const LOOK = '@2214221316240'

test('without 3D the character can still be changed, and it takes the place of an old animal picture', async ({ page }) => {
  await signedIn(page, explorer())
  await page.locator('.island-who').click()
  await card(page).getByRole('button', { name: 'My character' }).click()
  await card(page).getByRole('radio', { name: 'Winking' }).click()
  await card(page).getByRole('tab', { name: 'Hair' }).click()
  await card(page).getByRole('radio', { name: 'Braids' }).click()
  await card(page).getByRole('tab', { name: 'Clothes' }).click()
  await card(page).getByRole('radio', { name: 'Hoodie' }).click()
  await card(page).getByRole('radio', { name: 'Wellies' }).click()
  await card(page).getByRole('button', { name: 'Save' }).click()
  await expect(card(page)).toHaveCount(0)
  expect((await saved(page)).avatar).toMatch(/^@...8.2.{7}32$/)
})

test('in 3D: the character lives on the island, changes clothes and comes along to a lesson', async ({ page }, testInfo) => {
  test.setTimeout(120_000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.clock.setFixedTime(new Date('2027-06-10T12:00:00'))
  const picture = (name) => page.screenshot({ path: `e2e/screenshots/${testInfo.project.name}-hero-${name}.png` })
  await signedIn(page, explorer({ avatar: LOOK }), { world: true })
  await expect(menu(page, 'Quests')).toBeVisible({ timeout: 40_000 })
  await expect(page.locator('.island-who img.hero-picture')).toBeVisible({ timeout: 20_000 })
  await page.waitForTimeout(2500)
  await picture('island')
  await page.locator('.island-who').click()
  await card(page).getByRole('button', { name: 'My character' }).click()
  await expect(card(page).locator('.wardrobe-part img')).toHaveCount(13, { timeout: 20_000 }) // 8 moods, 5 things on the face
  await picture('face')
  await card(page).getByRole('tab', { name: 'Hair' }).click()
  await expect(card(page).locator('.wardrobe-part img')).toHaveCount(15, { timeout: 20_000 })
  await expect(card(page).locator('.hero-stage canvas')).toBeVisible()
  await page.waitForTimeout(1500)
  await picture('hair')
  await card(page).getByRole('tab', { name: 'Clothes' }).click()
  await card(page).getByRole('radio', { name: 'Dungarees' }).click()
  await expect(card(page).locator('.wardrobe-part img')).toHaveCount(20, { timeout: 20_000 })
  await page.waitForTimeout(1200)
  await picture('clothes')
  await card(page).getByRole('button', { name: 'Save' }).click()
  expect((await saved(page)).avatar[8]).toBe('3')
  await sign(page, 'Farm').click()
  await card(page).getByRole('button', { name: 'Start the lesson' }).click()
  await page.waitForTimeout(4000)
  await picture('lesson')
  expect(errors).toEqual([])
})

test('a new explorer starts with an own character', async ({ page }, testInfo) => {
  await page.goto('/')
  await page.getByRole('button', { name: /Create your explorer|New explorer/ }).first().click()
  await expect(page.locator('.hero-stage canvas')).toBeVisible({ timeout: 20_000 })
  await expect(page.locator('.wardrobe-part img')).toHaveCount(12, { timeout: 20_000 })
  // only the own character is left: no animals and no photos
  await expect(page.locator('.onboarding')).not.toContainText(/Animals|Manifest/)
  await page.waitForTimeout(1500)
  await page.screenshot({ path: `e2e/screenshots/${testInfo.project.name}-hero-new.png`, fullPage: true })
})
