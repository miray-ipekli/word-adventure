import { ALL_ITEMS } from '../src/data/topics.js'
import { expect, explorer, signedIn, test } from './fixtures.js'

const words = ALL_ITEMS.filter((w) => w.topic === 'animals' && w.level === 'beginner')
const cards = Object.fromEntries(
  words.slice(0, 12).map((w, i) => [w.id, { box: [2, 5, 6][i % 3], due: Date.now() + 9e8, lapses: 0, right: 1, wrong: 0, focus: false, at: 1 }]),
)
const loaded = (img) => img.evaluate((el) => el.decode().then(() => el.naturalWidth > 0))

test('the album shows found cards by tier and keeps the others hidden', async ({ page }, testInfo) => {
  await signedIn(page, explorer({ cards }))
  await page.locator('.map-shortcuts').getByRole('button', { name: 'Card album' }).click()
  await expect(page.locator('button.word-card')).toHaveCount(12)
  await expect(page.locator('.word-card.is-locked')).toHaveCount(words.length - 12)
  for (const tier of ['bronze', 'silver', 'gold']) await expect(page.locator(`.word-card.tier-${tier}`)).toHaveCount(4)
  await expect(page.locator('.album-page')).not.toContainText(words[15].en)
  expect(await loaded(page.locator('.word-card img').first())).toBe(true)
  await page.waitForTimeout(500)
  await page.screenshot({ path: `e2e/screenshots/${testInfo.project.name}-album.png` })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)

  await page.locator('button.word-card').first().click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('3 more right answers for silver')
  await page.waitForTimeout(400)
  await page.screenshot({ path: `e2e/screenshots/${testInfo.project.name}-album-card.png` })
  await dialog.getByRole('button', { name: 'Close' }).click()
  await page.getByRole('button', { name: 'Back to the map' }).click()
  await expect(page.locator('.quest-album')).toContainText('12 of 120 cards found · 4 gold')
})

test('a session shows the picture for a new word and after the answer, never in the question', async ({ page }, testInfo) => {
  const w = words[0]
  const due = { [w.id]: { box: 1, due: 1, lapses: 0, right: 0, wrong: 0, focus: false, at: 1 } }
  await signedIn(page, explorer({ cards: due }))
  await page.getByRole('button', { name: 'Review 1 word' }).click()
  await expect(page.locator('.options .option')).toHaveCount(4)
  await expect(page.locator('.word-picture')).toHaveCount(0)
  await page.locator('.options .option').first().click()
  expect(await loaded(page.locator('.feedback .word-picture img'))).toBe(true)
  await page.screenshot({ path: `e2e/screenshots/${testInfo.project.name}-picture-feedback.png` })
})

test('a new word is introduced with its picture', async ({ page }, testInfo) => {
  await signedIn(page, explorer())
  await page.getByRole('button', { name: /^Animals, \d+% explored/ }).click()
  await page.getByRole('button', { name: 'Play now' }).click()
  expect(await loaded(page.locator('.discover .word-picture img'))).toBe(true)
  await page.waitForTimeout(700)
  await page.screenshot({ path: `e2e/screenshots/${testInfo.project.name}-picture-discover.png` })
})
