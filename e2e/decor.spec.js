import { card, expect, explorer, menu, shot, signedIn, test } from './fixtures.js'

// Decorations need the real 3D island.
test.use({ launchOptions: { args: ['--ignore-gpu-blocklist', '--use-angle=d3d11'] } })

const saved = (page) => page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('word-adventure.cache.e2etest001')).data.village.decor ?? {}))

test('a decoration is bought, placed, put away and placed again for free', async ({ page }, testInfo) => {
  test.setTimeout(120_000)
  await page.emulateMedia({ reducedMotion: 'reduce' }) // the camera jumps instead of flying, however slow the computer is
  // 60 coins, all earned after the island began
  await signedIn(page, explorer({ xpLog: { old: { total: 300, days: {} } } }), { world: true })
  await expect(menu(page, 'Decorate')).toBeVisible({ timeout: 40_000 })
  const purse = page.locator('.island-purse')
  const before = parseInt(await purse.innerText())
  expect(before).toBeGreaterThan(20)

  // Giving up costs nothing.
  await menu(page, 'Decorate').click()
  await page.getByRole('button', { name: 'Street', exact: true }).click()
  await card(page).getByRole('button', { name: /^bench/ }).click()
  await page.getByRole('button', { name: 'Cancel' }).click()
  await expect(purse).toHaveText(new RegExp(`^${before}`))

  await page.getByRole('button', { name: 'Street', exact: true }).click()
  await card(page).getByRole('button', { name: /^bench/ }).click()
  await page.getByRole('button', { name: 'Turn' }).click()
  await page.getByRole('button', { name: 'Put it here' }).click()
  await expect(card(page)).toContainText('Looks great!')
  await expect(purse).toHaveText(new RegExp(`^${before - 15}`))
  expect(await saved(page)).toMatchObject([{ kind: 'bench', price: 15, out: true, turn: 0.79 }])
  await page.getByRole('button', { name: 'Close' }).click()
  await page.waitForTimeout(500) // the camera looks at the bench
  await shot(page, 'decor-placed', testInfo)

  const { width, height } = page.viewportSize()
  await page.mouse.click(width / 2, height * (width > height ? 0.385 : 0.42)) // a little above the middle: the ground is higher than the sea
  await page.getByRole('button', { name: 'Put it away' }).click({ timeout: 20_000 })
  expect(await saved(page)).toMatchObject([{ kind: 'bench', out: false }])
  await menu(page, 'Decorate').click()
  await page.getByRole('button', { name: 'Storage: 1' }).click()
  await card(page).getByRole('button', { name: /^bench/ }).click()
  await page.getByRole('button', { name: 'Put it here' }).click()
  await expect(page.locator('.place-bar')).toHaveCount(0)
  expect(await saved(page)).toMatchObject([{ kind: 'bench', out: true }])
  await expect(purse).toHaveText(new RegExp(`^${before - 15}`))
})

test('what is too dear says how many coins are missing', async ({ page }) => {
  test.setTimeout(90_000)
  await signedIn(page, explorer(), { world: true })
  await menu(page, 'Decorate').click({ timeout: 40_000 })
  await page.getByRole('button', { name: 'Big dreams', exact: true }).click()
  await card(page).getByRole('button', { name: /^fountain/ }).click()
  await expect(card(page)).toContainText(/Still missing: \d+ coins for fountain/)
  await expect(page.locator('.place-bar')).toHaveCount(0)
})
