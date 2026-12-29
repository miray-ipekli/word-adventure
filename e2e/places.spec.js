import { ALL_ITEMS } from '../src/data/topics.js'
import { card, expect, explorer, REPAIRED, SETTLED, sign, signedIn, test } from './fixtures.js'

test.use({ launchOptions: { args: ['--ignore-gpu-blocklist', '--use-angle=d3d11'] } })

const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('word-adventure.cache.e2etest001')).data)
const words = ALL_ITEMS.filter((w) => w.level === 'beginner' && w.kind === 'word').slice(0, 40)
const cardsOf = (list) => Object.fromEntries(list.map((w) => [w.id, { box: 2, due: Date.now() + 9e8, lapses: 0, right: 1, wrong: 0, focus: false, at: 1 }]))
const village = (games = {}) => ({ at: 1, from: 0, wild: SETTLED, built: { animals: { at: 2, price: 0, plot: 'p1' } }, games: { ...REPAIRED, ...games } })
const coins = (n) => ({ xpLog: { old: { total: n * 5, days: {} } } })
const done = { at: 1, price: 0 }

test('a better pier: improved for coins, and the sunken ship is found', async ({ page }) => {
  await page.clock.install()
  await signedIn(page, explorer({ village: village(), cards: cardsOf(words), ...coins(100) }))
  await sign(page, 'Dive').click()
  await expect(page.locator('.dive-card')).toContainText('Level 1')
  await page.getByRole('button', { name: 'Improve this place' }).click()
  await expect(card(page)).toContainText('Level 2')
  await card(page).getByRole('button', { name: /^Improve it:/ }).click()
  await expect(page.locator('.island-purse')).toHaveText(/^20/)
  await expect.poll(async () => (await saved(page)).village.games.dive2).toMatchObject({ price: 80 })
  await card(page).getByRole('button', { name: 'Play now' }).click()
  await page.getByRole('button', { name: 'Dive!' }).click()
  for (let i = 0; i < 10; i++) {
    const en = await page.locator('.dive-prompt strong').textContent()
    const texts = await page.locator('.dive-bubble').allTextContents()
    await page.locator('.dive-bubble').nth(texts.indexOf(words.find((w) => w.en === en).tr)).click({ force: true })
    if (i < 9) await page.clock.runFor(700)
  }
  await expect(page.locator('.game-find')).toContainText('You found the sunken ship! +10')
  await expect(page.locator('.dive-depth')).toHaveText('80 m')
  await expect(page.locator('.session-xp')).toHaveText(String(1 + 1 + 2 * 3 + 3 * 5 + 10))
})

test('a better beach: the fifth crate is golden and counts twice, XP does not', async ({ page }) => {
  await signedIn(page, explorer({ village: village({ falling2: done }), cards: cardsOf(words) }))
  await sign(page, 'Crates').click()
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  const answer = async (right) => {
    await expect(page.locator('.falling-choice[aria-disabled="false"]')).toHaveCount(3)
    const { tr } = words.find((w) => w.en === en)
    const texts = await page.locator('.falling-choice').allTextContents()
    await page.locator('.falling-choice').nth(right ? texts.indexOf(tr) : texts.findIndex((x) => x !== tr)).click()
  }
  let en
  for (let i = 1; i <= 8; i++) {
    await expect(page.locator('.falling-choice[aria-disabled="false"]')).toHaveCount(3)
    en = await page.locator('.falling-box strong').textContent()
    await expect(page.locator('.falling-crate.is-gold')).toHaveCount(i === 5 ? 1 : 0)
    await answer(i <= 5)
  }
  await expect(page.locator('.dive-card .stat', { hasText: 'Points' })).toContainText('6')
  await expect(page.locator('.stat-xp')).toContainText('+10')
  await expect.poll(async () => (await saved(page)).games.falling.best).toBe(6)
})

test('a better table waits until there are words for it', async ({ page }) => {
  await signedIn(page, explorer({ village: village(), cards: cardsOf(words.slice(0, 6)), ...coins(100) }))
  await sign(page, 'Cards').click()
  await page.getByRole('button', { name: 'Improve this place' }).click()
  await expect(card(page)).toContainText('You need 10 words with a picture for this round.')
  await expect(card(page).getByRole('button', { name: /^Improve it:/ })).toHaveCount(0)
})

test('in 3D: leaving on the way to the pier does not end under water, and the hut is built', async ({ page }, testInfo) => {
  test.setTimeout(120_000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await signedIn(page, explorer({ village: village({ dive2: done, falling2: done, falling3: done, memory2: done, memory3: done }), cards: cardsOf(words), ...coins(200) }), { world: true })
  await sign(page, 'Dive').evaluate((b) => b.click(), null, { timeout: 40_000 })
  await page.getByRole('button', { name: 'Improve this place' }).evaluate((b) => b.click())
  await card(page).getByRole('button', { name: /^Improve it:/ }).click()
  await expect(card(page)).toContainText('Level 3')
  await page.waitForTimeout(2500)
  await expect(page.locator('.is-game .in-world')).toHaveCount(0)
  await page.screenshot({ path: `e2e/screenshots/${testInfo.project.name}-places.png` })
  await page.getByRole('button', { name: 'Close' }).click()
  await expect(page.locator('.island-menu')).toBeVisible()
  await expect(sign(page, 'Dive')).toContainText('★★★')
  expect(errors).toEqual([])
})
