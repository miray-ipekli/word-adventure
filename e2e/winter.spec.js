import { expect, explorer, signedIn, test } from './fixtures.js'

const TOPICS = ['Animals', 'Food & Café', 'Daily Life & Home', 'Nature & Weather', 'Feelings']
const at = (page, iso) => page.clock.setFixedTime(new Date(iso))

test('the New Year map shows, and nothing on the ice blocks the islands', async ({ page }, testInfo) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await at(page, '2026-12-31T20:00:00')
  // All five islands open, so every one of them can be tapped.
  await signedIn(page, explorer({ openIslands: { beginner: 5 } }))
  await expect(page.locator('.map-stack.is-winter')).toBeVisible()
  for (const f of ['skater', 'fisher', 'snowman', 'tree']) await expect(page.locator(`.winter-${f}`)).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.waitForTimeout(800)
  await page.locator('.map-stack').screenshot({ path: `e2e/screenshots/${testInfo.project.name}-winter.png` })
  const islands = page.locator('.map-stack').getByRole('button', { name: /% explored$/ })
  await expect(islands).toHaveCount(TOPICS.length)
  for (let i = 0; i < TOPICS.length; i++) {
    await islands.nth(i).click()
    await expect(page.locator('.stage-path')).toBeVisible()
    await page.getByRole('button', { name: 'Back to the map' }).click()
  }
  expect(errors).toEqual([])
})

test('the summer map is back the day after the last winter day', async ({ page }, testInfo) => {
  await at(page, '2027-01-16T00:05:00')
  await signedIn(page)
  await expect(page.getByLabel('Your island map')).toBeVisible()
  await expect(page.locator('.is-winter, .map-winter, .map-snow')).toHaveCount(0)
  await page.waitForTimeout(800)
  await page.locator('.map-stack').screenshot({ path: `e2e/screenshots/${testInfo.project.name}-winter-over.png` })
})

test('with reduced motion the snow and the figures stand still', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await at(page, '2026-12-31T20:00:00')
  await signedIn(page)
  await expect(page.locator('.winter-skater')).toBeVisible()
  await page.waitForTimeout(500)
  const moving = await page.evaluate(
    () => document.getAnimations().filter((a) => a.playState === 'running' && a.effect.target?.closest?.('.map-winter, .map-snow')).length,
  )
  expect(moving).toBe(0)
})
