import { ALL_ITEMS } from '../src/data/topics.js'
import { expect, explorer, shot, signedIn, test } from './fixtures.js'

const words = ALL_ITEMS.filter((w) => w.level === 'beginner' && w.kind === 'word').slice(0, 20)
const card = { box: 2, due: Date.now() + 9e8, lapses: 0, right: 1, wrong: 0, focus: false, at: 1 }
const cards = Object.fromEntries(words.map((w) => [w.id, card]))
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('word-adventure.cache.e2etest001')).data)
const crateTop = async (page) => (await page.locator('.falling-crate').boundingBox()).y

async function answer(page, right) {
  const en = (await page.locator('.falling-box strong').textContent()).trim()
  const { tr } = words.find((w) => w.en === en)
  const texts = await page.locator('.falling-choice').allTextContents()
  expect(texts).toHaveLength(3)
  await page.locator('.falling-choice').nth(right ? texts.indexOf(tr) : texts.findIndex((x) => x !== tr)).click()
}

async function begin(page, data) {
  // Straight from the disk: the dev server can take seconds for a picture, the real site does not.
  await page.route('**/words/*.webp', (route) => route.fulfill({ path: `public/words/${route.request().url().split('/').pop()}` }))
  await page.clock.install()
  await signedIn(page, data)
  await page.locator('.map-shortcuts').getByRole('button', { name: 'Falling words' }).click()
}

test('caught crates count, speed goes up, and three misses end the game', async ({ page }, testInfo) => {
  await begin(page, explorer({ cards }))
  await page.clock.runFor(500)
  await shot(page, 'falling-ready', testInfo)
  await page.getByRole('button', { name: 'Start' }).click()

  await page.clock.runFor(200)
  const high = await crateTop(page)
  await page.clock.runFor(3000)
  expect(await crateTop(page)).toBeGreaterThan(high + 50)
  await shot(page, 'falling-play', testInfo)
  for (let i = 0; i < 5; i++) {
    await answer(page, true)
    if (i === 4) {
      await page.clock.runFor(200)
      await shot(page, 'falling-caught', testInfo)
    }
    await page.clock.runFor(800)
  }
  await expect(page.getByText('Speed 2')).toBeVisible()

  await answer(page, false)
  await page.clock.runFor(600)
  await expect(page.locator('.falling-choice.is-right')).toHaveCount(1)
  await page.waitForTimeout(500) // the drop into the water runs on real time
  // The picture is there, and the word stays above the water while the answer is shown.
  expect(await page.locator('.falling-crate img').evaluate((e) => e.naturalWidth)).toBeGreaterThan(0)
  const word = await page.locator('.falling-box strong').boundingBox()
  const sea = await page.locator('.falling-choices').boundingBox()
  expect(word.y + word.height).toBeLessThanOrEqual(sea.y - 9)
  expect(word.y + 120).toBeGreaterThan(sea.y)
  await expect(page.getByLabel('2 lives left')).toBeVisible()
  await shot(page, 'falling-wrong', testInfo)
  await page.clock.runFor(1500)

  // The other two crates fall into the water without an answer.
  await page.clock.runFor(8200)
  await expect(page.getByLabel('1 life left')).toBeVisible()
  await page.clock.runFor(12_000)
  await expect(page.getByText('New record!')).toBeVisible()
  await expect(page.locator('.stat-xp')).toContainText('+10')
  await expect(page.locator('.missed .word-chip')).toHaveCount(3)
  await shot(page, 'falling-done', testInfo)

  const after = await saved(page)
  expect(after.games.falling.best).toBe(5)
  expect(after.cards).toEqual(cards)
  await page.getByRole('button', { name: 'Back to the map' }).click()
  await expect(page.locator('.quest-falling')).toContainText('2 more mini games give XP today. Your record: 5')
})

test('the crate never covers the answers, and long words fit', async ({ page }, testInfo) => {
  const long = [...ALL_ITEMS].filter((w) => w.kind === 'word').sort((a, b) => b.en.length + b.tr.length - a.en.length - a.tr.length).slice(0, 12)
  await begin(page, explorer({ level: 'advanced', openIslands: { advanced: 1 }, cards: Object.fromEntries(long.map((w) => [w.id, card])) }))
  await page.getByRole('button', { name: 'Start' }).click()
  await page.clock.runFor(8700)
  const crate = await page.locator('.falling-crate').boundingBox()
  const first = page.locator('.falling-choice').first()
  expect(crate.y + crate.height).toBeLessThanOrEqual((await first.boundingBox()).y + 1)
  for (let i = 0; i < 3; i++) await expect(page.locator('.falling-choice').nth(i)).toBeInViewport({ ratio: 1 })
  const cut = await page.locator('.falling-box strong, .falling-choice').evaluateAll((els) => els.filter((e) => e.scrollWidth > e.offsetWidth).map((e) => e.textContent))
  expect(cut).toEqual([])
  await shot(page, 'falling-long', testInfo)
})

test('without enough words the button shows what is missing', async ({ page }) => {
  await signedIn(page, explorer())
  await page.locator('.map-shortcuts').getByRole('button', { name: 'Falling words' }).click()
  await expect(page.locator('.quest-falling')).toBeInViewport({ ratio: 0.9 })
  await expect(page.locator('.quest-falling').getByRole('button')).toBeDisabled()
})
