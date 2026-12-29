import { card, expect, explorer, menu, SETTLED, shot, signedIn, test } from './fixtures.js'

test.use({ launchOptions: { args: ['--ignore-gpu-blocklist', '--use-angle=d3d11'] } })

const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('word-adventure.cache.e2etest001')).data.village.decor)
const piece = (kind, i) => ({ kind, price: 0, at: 10 + i, x: 0, z: 0, turn: 0, out: false, moved: 10 + i })
const pieces = (...kinds) => Object.fromEntries(kinds.map((k, i) => [`d-${k}`, piece(k, i)]))
const village = (decor) => ({ at: 1, from: 0, wild: SETTLED, built: { animals: { at: 2, price: 0, plot: 'p1' } }, decor })

test('in 3D: the last piece of a shelf brings the prize', async ({ page }, testInfo) => {
  test.setTimeout(120_000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await signedIn(page, explorer({ village: village(pieces('rabbit', 'duck', 'cat')), xpLog: { old: { total: 500, days: {} } } }), { world: true })
  await menu(page, 'Decorate').click({ timeout: 40_000 })
  await page.getByRole('button', { name: 'Animals', exact: true }).click()
  await expect(card(page).locator('.shop-set')).toContainText('Collect the whole shelf and get: pony')
  await expect(card(page).locator('.shop-set')).toContainText('3 of 4 collected')
  await expect(card(page).getByRole('img', { name: 'You have this one.' })).toHaveCount(3)
  await shot(page, 'shelf', testInfo)
  await card(page).getByRole('button', { name: /^dog/ }).click()
  await page.getByRole('button', { name: 'Put it here' }).click()
  await card(page).getByRole('button', { name: 'Maybe later' }).click() // the dog stays without a name
  await expect(card(page)).toContainText('Shelf complete!', { timeout: 10_000 })
  await expect(card(page)).toContainText('“Animals”')
  expect((await saved(page))['set-animals']).toMatchObject({ kind: 'pony', price: 0, out: false })
  await card(page).getByRole('button', { name: 'Put it on the island' }).click()
  await page.getByRole('button', { name: 'Put it here' }).click()
  await expect.poll(async () => (await saved(page))['set-animals'].out).toBe(true)
  await expect(card(page)).toContainText('What is its name?')
  await page.getByRole('button', { name: 'Close' }).click()
  await menu(page, 'Decorate').click()
  await page.getByRole('button', { name: 'Animals', exact: true }).click()
  await expect(card(page).locator('.shop-set')).toContainText('The prize is yours: pony')
  expect(errors).toEqual([])
})

test('shelves that were full before bring their prizes one after the other', async ({ page }) => {
  const garden = ['flowers', 'plant', 'rock', 'sunflower', 'tree', 'palm', 'mushrooms', 'vegetables', 'appletree', 'beehive']
  await signedIn(page, explorer({ village: village(pieces(...garden, 'rabbit', 'duck', 'cat', 'dog')) }))
  await expect(card(page)).toContainText('watermill', { timeout: 10_000 })
  await page.getByRole('button', { name: 'Close' }).click()
  await expect(card(page)).toContainText('pony', { timeout: 10_000 })
  await page.getByRole('button', { name: 'Close' }).click()
  await page.waitForTimeout(2000)
  await expect(card(page)).toHaveCount(0)
})
