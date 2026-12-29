import { ALL_ITEMS } from '../src/data/topics.js'
import { card, expect, explorer, menu, REPAIRED, SETTLED, sign, signedIn, test } from './fixtures.js'

test.use({ launchOptions: { args: ['--ignore-gpu-blocklist', '--use-angle=d3d11'] } })

const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('word-adventure.cache.e2etest001')).data)
const NOW = new Date('2027-01-01T12:00:00') // sailors: 3 days, 3 games, 3 sessions
const words = ALL_ITEMS.filter((w) => w.level === 'beginner' && w.kind === 'word').slice(0, 12)
const cards = Object.fromEntries(words.map((w) => [w.id, { box: 2, due: +NOW + 9e8, lapses: 0, right: 1, wrong: 0, focus: false, at: 1 }]))
const person = (did, days) =>
  explorer({
    cards,
    xpLog: { old: { total: 500, days: Object.fromEntries(days.map((d) => [d, 20])) } },
    village: { at: 1, from: 0, wild: SETTLED, built: { animals: { at: 2, price: 0, plot: 'p1' } }, games: REPAIRED, week: { id: '2026-12-28', did: { other: did } } },
  })

test('the last task of the week is finished with a mini game and brings the lighthouse', async ({ page }) => {
  await page.clock.setFixedTime(NOW)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await signedIn(page, person({ session: 3, game: 2 }, ['2026-12-28', '2026-12-30']))
  await expect(sign(page, 'Sailor week')).toContainText('1/3')
  await sign(page, 'Sailor week').click()
  await expect(card(page)).toContainText('The boat stays for 3 more days.')
  await expect(card(page).locator('.week-tasks li')).toHaveText([/3 different days\s*2\/3/, /3 mini games\s*2\/3/, /3 lessons or reviews\s*3\/3/])
  await page.getByRole('button', { name: 'Close' }).click()
  await sign(page, 'Crates').click()
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  for (let i = 0; i < 4; i++) {
    await expect(page.locator('.falling-choice[aria-disabled="false"]')).toHaveCount(3)
    const en = await page.locator('.falling-box strong').textContent()
    const texts = await page.locator('.falling-choice').allTextContents()
    const { tr } = words.find((w) => w.en === en)
    await page.locator('.falling-choice').nth(i ? texts.findIndex((x) => x !== tr) : texts.indexOf(tr)).click()
  }
  await page.getByRole('button', { name: 'Back to the island' }).click()
  await expect(page.locator('.island-news')).toContainText('Task of the week done!')
  await expect(card(page)).toContainText('You finished all three tasks!')
  await expect(card(page)).toContainText('lighthouse')
  const { village } = await saved(page)
  expect(Object.keys(village.weeks['2026-12-28']).sort()).toEqual(['days', 'game', 'session'])
  expect(village.decor['week-2026-12-28']).toMatchObject({ kind: 'lighthouse', price: 0 })
  await page.getByRole('button', { name: 'Close' }).click()
  await expect(sign(page, 'Sailor week')).toContainText('✓')
  await menu(page, 'Quests').click()
  await expect(card(page)).toContainText('The boat comes back on Monday.')
  expect(errors).toEqual([])
})

test('in 3D: the boat lies at the coast, and its present is put on the island', async ({ page }, testInfo) => {
  test.setTimeout(120_000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.setFixedTime(NOW)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await signedIn(page, person({ session: 3, game: 3 }, ['2026-12-28', '2026-12-29', '2026-12-30']), { world: true })
  await expect(card(page)).toContainText('lighthouse', { timeout: 40_000 })
  await page.screenshot({ path: `e2e/screenshots/${testInfo.project.name}-week.png` })
  await page.getByRole('button', { name: 'Put it on the island' }).click()
  await page.getByRole('button', { name: 'Put it here' }).click()
  await expect.poll(async () => (await saved(page)).village.decor['week-2026-12-28'].out).toBe(true)
  await sign(page, 'Sailor week').evaluate((b) => b.click())
  await expect(card(page)).toContainText('Presents of the boat: 1 of 8')
  expect(errors).toEqual([])
})
