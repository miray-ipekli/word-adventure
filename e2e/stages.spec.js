import { activeWords, stagesOf } from '../src/lib/srs.js'
import { expect, explorer, card as cardOf, shot, sign, signedIn, test } from './fixtures.js'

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
  await sign(page, 'Farm').click()
  await expect(page.locator('.stage-stop')).toHaveCount(stages.length)
  await expect(cardOf(page)).toContainText('Stage 1: answer 1 more')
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
  await expect(page.locator('.stage-result')).toContainText('Every stage has a star now!')
  await page.waitForTimeout(1200)
  await shot(page, 'stage-won', testInfo)
  await page.getByRole('button', { name: 'Back to the island' }).click()
  await expect(page.locator('.island-news')).toContainText('coins')
  // The story of the building is open now, the role-play still needs two stars everywhere.
  await sign(page, 'Farm').click()
  await expect(cardOf(page).getByRole('button', { name: 'Listen to the story' })).toBeVisible()
  await sign(cardOf(page), 'Role-play').click()
  await expect(cardOf(page).getByRole('status')).toContainText('Opens when every stage has two stars')
})
