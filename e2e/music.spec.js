import { expect, explorer, signedIn, test } from './fixtures.js'

const music = (page) => page.evaluate(() => window.__music())

test('music waits for the first tap, then follows the screen and the music button', async ({ page }) => {
  await signedIn(page, explorer())
  await expect(page.getByLabel('Your island map')).toBeVisible()
  expect((await music(page)).unlocked).toBe(false) // browsers allow sound only after a tap

  const mapFile = page.waitForResponse(/music\/map\.mp3/)
  await page.locator('.pip-card').getByRole('button').click()
  await expect.poll(async () => (await music(page)).playing).toBe('map')
  expect([200, 206]).toContain((await mapFile).status())

  await page.getByRole('button', { name: /^Animals, \d+% explored/ }).click()
  await expect.poll(async () => (await music(page)).playing).toBe('map')
  await page.getByRole('button', { name: 'Play now' }).click()
  await expect.poll(async () => (await music(page)).playing).toBe('session')

  await page.getByRole('button', { name: 'Leave the adventure' }).click()
  await page.getByRole('button', { name: 'Back to the map' }).click()
  await expect.poll(async () => (await music(page)).playing).toBe('map')

  await page.getByRole('button', { name: 'Turn music off' }).click()
  await expect.poll(async () => (await music(page)).playing).toBe(null)
  await page.getByRole('button', { name: 'Turn music on' }).click()
  await expect.poll(async () => (await music(page)).playing).toBe('map')
})

test('a finished session ends with the victory stinger instead of the loop', async ({ page }) => {
  const DAY = 86400000
  const { ALL_ITEMS } = await import('../src/data/topics.js')
  const due = ALL_ITEMS.filter((w) => w.level === 'intermediate' && w.kind === 'word')[10]
  const cards = { [due.id]: { box: 4, due: Date.now() - 1000, lapses: 0, right: 3, wrong: 0, focus: false, at: Date.now() - 2 * DAY } }
  await signedIn(page, explorer({ level: 'intermediate', openIslands: { intermediate: 1 }, cards }))
  await page.getByRole('button', { name: 'Review 1 word' }).click()
  await expect.poll(async () => (await music(page)).playing).toBe('session')
  await page.locator('.type-form input').fill(due.en)
  await page.locator('.type-form input').press('Enter')
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByText('Adventure complete!')).toBeVisible()
  await expect.poll(async () => (await music(page)).stingers).toEqual(['win'])
  expect((await music(page)).playing).toBe(null)
})
