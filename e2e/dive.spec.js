import { ALL_ITEMS } from '../src/data/topics.js'
import { expect, explorer, card, shot, sign, signedIn, test } from './fixtures.js'

const words = ALL_ITEMS.filter((w) => w.level === 'beginner' && w.kind === 'word').slice(0, 20)
const cards = Object.fromEntries(
  words.map((w) => [w.id, { box: 2, due: Date.now() + 9e8, lapses: 0, right: 1, wrong: 0, focus: false, at: 1 }]),
)
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('word-adventure.cache.e2etest001')).data)

async function answer(page, right) {
  const en = await page.locator('.dive-prompt strong').textContent()
  const { tr } = words.find((w) => w.en === en)
  const bubbles = page.locator('.dive-bubble')
  const texts = await bubbles.allTextContents()
  for (const text of texts) expect(words.some((w) => w.tr === text)).toBe(true) // only words already met
  const i = right ? texts.indexOf(tr) : texts.findIndex((x) => x !== tr)
  await bubbles.nth(i).click({ force: true }) // the bubbles never stop floating
}

test('a dive collects treasure, gives XP and a record, and leaves the boxes alone', async ({ page }, testInfo) => {
  await page.clock.install()
  await signedIn(page, explorer({ cards }))
  await sign(page, 'Dive').click()
  await expect(page.locator('.dive-card')).toContainText('3 more mini games give XP today.')
  await page.clock.runFor(500)
  await shot(page, 'dive-ready', testInfo)
  await page.getByRole('button', { name: 'Dive!' }).click()

  for (let i = 0; i < 6; i++) {
    await page.clock.runFor(700)
    await answer(page, true)
  }
  await expect(page.locator('.dive-depth')).toHaveText('30 m')
  await page.clock.runFor(1500)
  await shot(page, 'dive-play', testInfo)
  await answer(page, false)
  await page.clock.runFor(300)
  await expect(page.locator('.dive-bubble.is-right')).toHaveCount(1)
  await shot(page, 'dive-wrong', testInfo)

  await page.clock.runFor(65_000)
  await expect(page.getByText('New record!')).toBeVisible()
  await expect(page.locator('.stat-xp')).toContainText('+12')
  await expect(page.locator('.missed .word-chip')).toHaveCount(1)
  await shot(page, 'dive-done', testInfo)

  const after = await saved(page)
  expect(after.games.dive.best).toBe(1 + 1 + 2 + 2 + 2 + 3)
  expect(after.cards).toEqual(cards)
  await page.getByRole('button', { name: 'Back to the island' }).click()
  await sign(page, 'Dive').click()
  await expect(page.locator('.is-game')).toContainText('2 more mini games give XP today. Your record: 11')
})

test('running out of air on a wrong bubble ends the dive', async ({ page }) => {
  await page.clock.install()
  await signedIn(page, explorer({ cards }))
  await sign(page, 'Dive').click()
  await page.getByRole('button', { name: 'Dive!' }).click()
  await page.clock.runFor(58_000)
  await answer(page, false)
  await page.clock.runFor(1600)
  await expect(page.getByText('A short dive this time')).toBeVisible()
  expect((await saved(page)).xpLog).toEqual({})
})

test('without enough words the sign says what is missing', async ({ page }) => {
  await signedIn(page, explorer())
  await sign(page, 'Dive').click()
  await expect(card(page)).toContainText('Discover a few words in a lesson first.')
  await expect(page.locator('.is-game .screen')).toHaveCount(0)
})
