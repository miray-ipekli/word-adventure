import { activeWords, stagesOf } from '../src/lib/srs.js'
import { todayKey } from '../src/lib/progress.js'
import { card, expect, explorer, menu, shot, sign, signedIn, test } from './fixtures.js'

// The decoration that somebody wishes for is put up on the real 3D island.
test.use({ launchOptions: { args: ['--ignore-gpu-blocklist', '--use-angle=d3d11'] } })

const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('word-adventure.cache.e2etest001')).data)
const wishing = (wish, village = {}, more = {}) => {
  const base = explorer(more)
  return { ...base, village: { ...base.village, ...village, wishes: { day: todayKey(), list: [{ topic: 'animals', at: 1000, ...wish }] } } }
}

test('a lesson fulfils a wish; the fifth heart brings a present', async ({ page }, testInfo) => {
  // Every word is met and only one is due, so the lesson has a single question.
  const player = wishing({ ask: 'lesson' }, { friends: { animals: { a: 8, b: 8, c: 8, d: 8 } } })
  const last = stagesOf(player, 'animals')[0].words[0]
  player.cards = Object.fromEntries(activeWords(player, 'animals').map((w) => [w.id, { box: w === last ? 1 : 2, best: w === last ? 1 : 2, due: w === last ? 1 : Date.now() + 9e8, lapses: 0, right: 1, wrong: 0, focus: false, at: 1 }]))
  await signedIn(page, player)
  await expect(menu(page, 'Quests')).toContainText('2') // a word to review and a wish
  await menu(page, 'Quests').click()
  await expect(card(page)).toContainText('Please teach me some animal words!')
  await shot(page, 'wishes', testInfo)
  await card(page).getByRole('button', { name: 'Visit Mert' }).click()
  await expect(card(page).getByRole('img', { name: 'Friendship: 4 of 5' })).toBeVisible()
  await card(page).getByRole('button', { name: 'Show the Turkish' }).click()
  await expect(card(page)).toContainText('Lütfen bana biraz hayvan kelimesi öğret!')
  await shot(page, 'wish', testInfo)
  await card(page).locator('.wish').getByRole('button', { name: 'Start the lesson' }).click()

  const options = page.locator('.options .option')
  await expect(options).toHaveCount(4)
  const texts = await options.allInnerTexts()
  await options.nth(texts.findIndex((x) => x.includes(last.tr) || x.toLowerCase().includes(last.en.toLowerCase()))).click()
  await page.getByRole('button', { name: /Continue|Next|Finish/ }).click()
  await page.getByRole('button', { name: 'Back to the island' }).click()
  await expect(page.locator('.island-news')).toContainText('Mert says: Thank you!')
  await expect(card(page)).toContainText('A present from Mert')
  await expect(card(page)).toContainText('doghouse')
  await shot(page, 'gift', testInfo)
  const { village } = await saved(page)
  expect(village.friends.animals[todayKey()]).toBe(8)
  expect(village.decor['gift-animals']).toMatchObject({ kind: 'doghouse', price: 0, out: false })

  await page.getByRole('button', { name: 'Close' }).click()
  await sign(page, 'Farm').click()
  await expect(card(page)).toContainText('Thank you for today!')
})

test('leaving a lesson early fulfils nothing', async ({ page }) => {
  await signedIn(page, wishing({ ask: 'lesson' }))
  await sign(page, 'Farm').click()
  await card(page).locator('.wish').getByRole('button', { name: 'Start the lesson' }).click()
  await expect(page.getByLabel(/Step 1 of/)).toBeVisible()
  await page.getByRole('button', { name: 'Leave the adventure' }).click()
  await sign(page, 'Farm').click()
  await expect(card(page)).toContainText('Please teach me')
  expect((await saved(page)).village.friends).toBeUndefined()
})

test('a new day brings a wish by itself', async ({ page }) => {
  await signedIn(page, explorer())
  await expect(sign(page, /Farm.*💬/)).toBeVisible()
  await expect.poll(async () => (await saved(page)).village.wishes?.day).toBe(todayKey())
})

test('the island light can stay at day', async ({ page }, testInfo) => {
  await signedIn(page, explorer())
  await page.locator('.island-who').click()
  await card(page).getByRole('button', { name: 'Settings' }).click()
  await expect(page.getByRole('button', { name: 'Like your clock' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Always day' }).click()
  await shot(page, 'settings', testInfo)
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect.poll(async () => (await saved(page)).light).toBe('day')
})

test('in 3D: a wished bench is put up at night', async ({ page }, testInfo) => {
  test.setTimeout(120_000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const night = new Date()
  night.setHours(22, 30)
  await page.clock.setFixedTime(night)
  await signedIn(page, wishing({ ask: 'decor', what: 'bench' }, {}, { xpLog: { old: { total: 100, days: {} } } }), { world: true }) // 20 coins
  await expect(menu(page, 'Decorate')).toBeVisible({ timeout: 40_000 })
  await expect(page.locator('.sign-wish')).toHaveCount(1)
  await page.waitForTimeout(800)
  await page.screenshot({ path: `e2e/screenshots/${testInfo.project.name}-night.png` })
  await sign(page, 'Farm').evaluate((e) => e.click())
  await expect(card(page)).toContainText('I would like a bench on our island.')
  await card(page).getByRole('button', { name: 'Put it up' }).click()
  await page.getByRole('button', { name: 'Put it here' }).click()
  await expect(page.locator('.island-news')).toContainText('Mert says: Thank you!')
  await expect(page.locator('.island-purse')).toHaveText(/^15/) // 20 - 15 + 10
  await expect(page.locator('.sign-wish')).toHaveCount(0)
})
