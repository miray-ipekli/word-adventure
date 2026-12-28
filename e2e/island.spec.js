import { ALL_ITEMS } from '../src/data/topics.js'
import { card, expect, explorer, menu, shot, sign, signedIn, test } from './fixtures.js'

// Two of these tests draw the real 3D island.
test.use({ launchOptions: { args: ['--ignore-gpu-blocklist', '--use-angle=d3d11'] } })

const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('word-adventure.cache.e2etest001')).data)
const xp = (n) => ({ xpLog: { old: { total: n, days: {} } } })

test('old work becomes a gift, the first building is free, and the island is saved', async ({ page }, testInfo) => {
  await signedIn(page, explorer({ village: undefined, topics: ['animals', 'food', 'daily', 'nature', 'feelings'], ...xp(500) }))
  await expect(card(page)).toContainText('Welcome to your island!')
  await expect(card(page)).toContainText('100')
  await shot(page, 'island-welcome', testInfo)
  await card(page).getByRole('button', { name: 'Start' }).click()

  await sign(page, 'Empty plot').click()
  await sign(card(page), 'Farm').click()
  await card(page).getByRole('button', { name: 'Build: the first one is free' }).click()
  await expect(card(page)).toContainText('Learn', { timeout: 8000 }) // finished: the card of the building
  await expect(page.locator('.island-purse')).toHaveText(/^100/)
  await page.getByRole('button', { name: 'Close' }).click()

  // The second one costs coins.
  await sign(page, 'Empty plot').click()
  await sign(card(page), 'Café').click()
  await card(page).getByRole('button', { name: /^Build:/ }).click()
  await expect(page.locator('.island-purse')).toHaveText(/^70/)
  await page.waitForTimeout(3200)
  await page.reload()
  await expect(sign(page, 'Café')).toBeVisible()
  await expect(card(page)).toHaveCount(0)
  await expect(page.locator('.island-purse')).toHaveText(/^70/)
  expect(Object.keys((await saved(page)).village.built)).toEqual(['animals', 'food'])
})

test('without coins nothing can be built', async ({ page }) => {
  await signedIn(page, explorer())
  await sign(page, 'Empty plot').click()
  await sign(card(page), 'Café').click()
  await expect(card(page).getByRole('button', { name: /^Build:/ })).toBeDisabled()
  await expect(card(page)).toContainText('Still missing: 30')
})

test('the castle explains a closed exam and starts an open one', async ({ page }) => {
  const now = Date.now()
  const cards = Object.fromEntries(
    ALL_ITEMS.filter((w) => ['animals', 'food'].includes(w.topic) && w.level === 'beginner').map((w) => [w.id, { box: 5, best: 5, due: now + 9e8, lapses: 0, right: 3, wrong: 0, focus: false, at: 1 }]),
  )
  const built = { animals: { at: 1, price: 0, plot: 'p1' }, food: { at: 2, price: 0, plot: 'p2' } }
  await signedIn(page, explorer({ cards, islands: { 'beginner:animals': { storyAt: 1, roleplayAt: 1 } }, village: { at: 1, from: 0, built } }))
  await sign(page, 'Castle').click()
  await sign(card(page), 'Café').click()
  await expect(card(page)).toContainText('Listen to the story first.')
  await sign(card(page), 'Farm').click()
  await expect(page.getByText('Castle exam', { exact: true })).toBeVisible()
})

test('home keeps the own words, and tricky words start from the word list', async ({ page }) => {
  const [w] = ALL_ITEMS.filter((x) => x.level === 'beginner')
  await signedIn(page, explorer({ cards: { [w.id]: { box: 1, due: 1, lapses: 1, right: 0, wrong: 1, focus: true, at: 1 } } }))
  await sign(page, 'Your home').click()
  await card(page).getByRole('button', { name: 'Add or see words' }).click()
  await page.getByPlaceholder('e.g. brainstorm', { exact: true }).fill('lighthouse')
  await page.getByPlaceholder('e.g. beyin fırtınası').fill('deniz feneri')
  await page.getByRole('button', { name: 'Add to my home' }).click()
  await page.getByRole('button', { name: 'Back to the island' }).click()
  await sign(page, 'Your home').click()
  await expect(card(page)).toContainText('Your own words live here: 1 word.')
  await card(page).getByRole('button', { name: 'Practice my words' }).click()
  await expect(page.getByLabel(/Step 1 of/)).toBeVisible()
  await page.getByRole('button', { name: 'Leave the adventure' }).click()

  await menu(page, 'My words').click()
  await page.getByRole('button', { name: /Fight tricky words now/ }).click()
  await expect(page.getByLabel(/Step 1 of/)).toBeVisible()
})

test('conquering every topic opens the chest and the next level', async ({ page }) => {
  const topics = ['animals', 'food', 'daily', 'nature', 'feelings']
  const islands = Object.fromEntries(topics.map((id) => ['beginner:' + id, { storyAt: 1, roleplayAt: 1, examPassedAt: 1 }]))
  await signedIn(page, explorer({ topics, islands }))
  await sign(page, 'Castle').click()
  await expect(card(page)).toContainText('Treasure found!')
  await card(page).getByRole('button', { name: 'Go to Intermediate' }).click()
  await expect.poll(async () => (await saved(page)).level).toBe('intermediate')
  await expect(sign(page, 'Farm')).toBeVisible() // the buildings stay
})

test.describe('in 3D', () => {
  test('a lesson starts at its building and ends back on the island', async ({ page }, testInfo) => {
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await signedIn(page, explorer(), { world: true })
    await expect(page.locator('canvas')).toBeVisible({ timeout: 40_000 })
    await expect(sign(page, 'Farm')).toBeAttached({ timeout: 40_000 })
    await page.waitForTimeout(1500)
    await page.screenshot({ path: `e2e/screenshots/${testInfo.project.name}-world.png` })
    // Inside the page: the signs move with the camera, and on a phone some are off the screen.
    await sign(page, 'Farm').evaluate((e) => e.click())
    await card(page).getByRole('button', { name: 'Start the lesson' }).click()
    await expect(page.getByLabel(/Step 1 of/)).toBeVisible()
    await page.waitForTimeout(2000)
    await page.screenshot({ path: `e2e/screenshots/${testInfo.project.name}-world-lesson.png` })
    await page.getByRole('button', { name: 'Leave the adventure' }).click()
    await expect(menu(page, 'Quests')).toBeVisible()
    expect(errors).toEqual([])
  })

  test('the sea moves', async ({ page }) => {
    // Summer and no other movement: no snow, no butterflies, and the camera stands still.
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.clock.setFixedTime(new Date('2027-06-10T12:00:00'))
    await signedIn(page, explorer(), { world: true })
    await expect(sign(page, 'Farm')).toBeAttached({ timeout: 40_000 })
    await page.waitForTimeout(3000)
    const water = { clip: { x: 0, y: page.viewportSize().height * 0.72, width: 120, height: 60 } }
    const first = await page.screenshot(water)
    await page.waitForTimeout(1500)
    expect(first.equals(await page.screenshot(water)), 'the sea stands still').toBe(false)
  })

  test('when the models do not arrive, the plain island opens', async ({ page }) => {
    await page.route('**/models/*.glb', (route) => route.abort())
    await signedIn(page, explorer(), { world: true })
    await expect(page.locator('.flat-island')).toBeVisible({ timeout: 40_000 })
    await sign(page, 'Farm').click()
    await card(page).getByRole('button', { name: 'Start the lesson' }).click()
    await expect(page.getByLabel(/Step 1 of/)).toBeVisible()
  })
})
