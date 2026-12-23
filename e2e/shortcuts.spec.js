import { ALL_ITEMS } from '../src/data/topics.js'
import { expect, explorer, signedIn, test } from './fixtures.js'

const words = ALL_ITEMS.filter((w) => w.level === 'beginner' && w.kind === 'word').slice(0, 10)
const cards = Object.fromEntries(words.map((w) => [w.id, { box: 2, due: Date.now() + 9e8, lapses: 0, right: 1, wrong: 0, focus: false, at: 1 }]))
const button = (page, name) => page.locator('.map-shortcuts').getByRole('button', { name })

test('the map has buttons for the family quest and the dive', async ({ page }, testInfo) => {
  await signedIn(page, explorer({ cards }))
  await expect(button(page, 'Treasure dive')).toBeInViewport({ ratio: 1 })
  await expect(button(page, 'Family quest')).toBeInViewport({ ratio: 1 })
  await page.waitForTimeout(800)
  await page.screenshot({ path: `e2e/screenshots/${testInfo.project.name}-shortcuts.png` })
  await button(page, 'Family quest').click()
  await expect(page.locator('.quest-family')).toBeInViewport({ ratio: 0.9 })
  await button(page, 'Treasure dive').click()
  await expect(page.locator('.dive-card')).toBeVisible()
})

test('without enough words the dive button shows what is missing', async ({ page }) => {
  await signedIn(page, explorer())
  await button(page, 'Treasure dive').click()
  await expect(page.locator('.quest-dive')).toBeInViewport({ ratio: 0.9 })
  await expect(page.locator('.dive-card')).toHaveCount(0)
})
