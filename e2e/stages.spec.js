import { activeWords, stagesOf } from '../src/lib/srs.js'
import { expect, explorer, shot, signedIn, test } from './fixtures.js'

const later = Date.now() + 9e8
const card = (box, due = later) => ({ box, best: box, due, lapses: 0, right: 1, wrong: 0, focus: false, at: 1 })
const base = explorer({ level: 'intermediate', openIslands: { intermediate: 1 } })
const stages = stagesOf(base, 'animals')

test('answering the last word of a stage wins its star', async ({ page }, testInfo) => {
  // Everything is met; only one word of stage 1 still needs its first right answer.
  const cards = Object.fromEntries(activeWords(base, 'animals').map((w) => [w.id, card(2)]))
  const last = stages[0].words[0]
  cards[last.id] = card(1, 1)
  await signedIn(page, { ...base, cards })
  await expect(page.getByRole('button', { name: /^Food & Café, locked/ })).toBeVisible()
  await page.getByRole('button', { name: /^Animals, \d+% explored/ }).click()
  await expect(page.locator('.stage-stop')).toHaveCount(stages.length)
  await expect(page.locator('.island-next')).toContainText('Stage 1: answer 1 more')
  await page.waitForTimeout(500)
  await shot(page, 'stages', testInfo)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.locator('button.stage-node').click()

  // The question is one of three kinds; the right option is the Turkish or the English word.
  const options = page.locator('.options .option')
  await expect(options).toHaveCount(4)
  const texts = await options.allInnerTexts()
  const right = texts.findIndex((x) => x.includes(last.tr) || x.toLowerCase().includes(last.en.toLowerCase()))
  await options.nth(right).click()
  await page.getByRole('button', { name: /Continue|Next|Finish/ }).click()
  await expect(page.locator('.stage-won')).toHaveText('You won a star!')
  await expect(page.locator('.stage-result')).toContainText('sail to the next island')
  await page.waitForTimeout(1200)
  await shot(page, 'stage-won', testInfo)
  await page.getByRole('button', { name: 'Back to the island' }).click()
  await page.getByRole('button', { name: 'Back to the map' }).click()
  await expect(page.getByRole('button', { name: /^Food & Café, \d+% explored/ })).toBeVisible()
})
