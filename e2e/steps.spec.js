import { activeWords, stagesOf } from '../src/lib/srs.js'
import { card, expect, explorer, sign, signedIn, test, SETTLED } from './fixtures.js'

test.use({ launchOptions: { args: ['--ignore-gpu-blocklist', '--use-angle=d3d11'] } })

const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('word-adventure.cache.e2etest001')).data)

// A new building whose lesson has a single question: every word is met and only one is due.
function builder(steps) {
  const p = explorer({ village: { at: 1, from: 0, wild: SETTLED, built: { animals: { at: 2, price: 0, plot: 'p1', grows: true } }, ...(steps ? { steps: { animals: steps } } : {}) } })
  const last = stagesOf(p, 'animals')[0].words[0]
  p.cards = Object.fromEntries(activeWords(p, 'animals').map((w) => [w.id, { box: w === last ? 1 : 3, best: w === last ? 1 : 3, due: w === last ? 1 : 9e14, lapses: 0, right: w === last ? 1 : 0, wrong: 0, focus: false, at: 1 }]))
  return { p, last }
}

async function lesson(page, last) {
  await sign(page, 'Farm').evaluate((e) => e.click())
  await card(page).getByRole('button', { name: 'Start the lesson' }).click()
  const options = page.locator('.options .option')
  await expect(options).toHaveCount(4)
  const texts = await options.allInnerTexts()
  await options.nth(texts.findIndex((x) => x.includes(last.tr) || x.toLowerCase().includes(last.en.toLowerCase()))).click()
  await page.getByRole('button', { name: /Continue|Next|Finish/ }).click()
  await page.getByRole('button', { name: 'Back to the island' }).click()
}

test('one lesson puts up the next part and says what comes after it', async ({ page }) => {
  const { p, last } = builder()
  await signedIn(page, p)
  await expect(sign(page, 'Farm 1/6')).toBeVisible()
  await sign(page, 'Farm').click()
  await expect(card(page)).toContainText('Next: Ground floor')
  await expect(card(page)).toContainText('Finish one lesson, story or role-play here.')
  await page.getByRole('button', { name: 'Close' }).click()
  await lesson(page, last)
  await expect(page.locator('.island-news')).toContainText('Farm: Ground floor is ready!')
  await sign(page, 'Farm 2/6').click()
  await expect(card(page)).toContainText('Next: Upper floor')
  expect(Object.keys((await saved(page)).village.steps.animals)).toEqual(['2'])
})

test('after the roof the words of the topic bring the garden', async ({ page }) => {
  const { p } = builder({ 2: 1, 3: 1, 4: 1 })
  await signedIn(page, p)
  await sign(page, 'Farm 4/6').click()
  await expect(card(page)).toContainText('Next: Garden')
  await expect(card(page)).toContainText(/Learn \d+ more words/)
})

test('in 3D: the roof comes on after the lesson', async ({ page }, testInfo) => {
  test.setTimeout(120_000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.clock.setFixedTime(new Date('2027-06-10T12:00:00'))
  const { p, last } = builder({ 2: 1, 3: 1 })
  await signedIn(page, p, { world: true })
  await expect(sign(page, 'Farm')).toBeAttached({ timeout: 40_000 })
  await page.waitForTimeout(2000)
  await lesson(page, last)
  const picture = (name) => page.screenshot({ path: `e2e/screenshots/${testInfo.project.name}-${name}.png` })
  await page.waitForTimeout(1600)
  await picture('roof-1')
  await page.waitForTimeout(1200)
  await picture('roof-2')
  await expect(page.locator('.sign-level', { hasText: '4/6' })).toHaveCount(1)
  await page.waitForTimeout(1500)
  await picture('roof-3')
  expect(errors).toEqual([])
})
