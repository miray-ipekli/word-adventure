import { ALL_ITEMS } from '../src/data/topics.js'
import { expect, explorer, shot, signedIn, test } from './fixtures.js'

const cards = Object.fromEntries(
  ALL_ITEMS.filter((w) => w.topic === 'animals' && w.level === 'beginner').map((w) => [
    w.id,
    { box: 5, due: Date.now() + 9e8, lapses: 0, right: 3, wrong: 0, focus: false, at: 1 },
  ]),
)
const tip = (page) => page.locator('.gloss-tip')

test('every word of a story shows its Turkish on hover or tap', async ({ page, isMobile }, testInfo) => {
  await signedIn(page, explorer({ cards }))
  await page.getByRole('button', { name: /^Animals, \d+% explored/ }).click()
  await page.getByRole('button', { name: 'Read the story' }).first().click()
  const words = page.locator('.story-lines .gloss')
  const n = await words.count()
  expect(n).toBeGreaterThan(20)
  for (const i of [0, 3, 8, n - 1]) {
    await (isMobile ? words.nth(i).tap() : words.nth(i).hover())
    await expect(tip(page)).toHaveCount(1)
    await expect(tip(page)).not.toBeEmpty()
    const box = await tip(page).boundingBox()
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize().width)
  }
  await page.screenshot({ path: `e2e/screenshots/${testInfo.project.name}-gloss-story.png` })
  // Pointing or tapping elsewhere closes it.
  await (isMobile ? page.locator('.session-title').tap() : page.locator('.session-title').hover())
  await expect(tip(page)).toHaveCount(0)

  // In the quiz a tap on an option still answers.
  await page.getByRole('button', { name: /I read it/ }).click()
  await page.locator('.option').first().click()
  await expect(page.locator('.option.is-right')).toHaveCount(1)
})

test('the example sentence of a new word shows meanings too', async ({ page, isMobile }, testInfo) => {
  await signedIn(page, explorer())
  await page.getByRole('button', { name: /^Animals, \d+% explored/ }).click()
  await page.getByRole('button', { name: 'Play now' }).click()
  const word = page.locator('.discover-ex .gloss').first()
  await (isMobile ? word.tap() : word.hover())
  await expect(tip(page)).toBeVisible()
  await shot(page, 'gloss-example', testInfo)
})
