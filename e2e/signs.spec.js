import { card, expect, explorer, menu, signedIn, test } from './fixtures.js'

test.use({ launchOptions: { args: ['--ignore-gpu-blocklist', '--use-angle=d3d11'] } })

test('the signs of the island do not lie on each other, and on a phone they are round', async ({ page }, testInfo) => {
  const phone = testInfo.project.name === 'phone'
  await signedIn(page, explorer({ light: 'day' }), { world: true })
  const signs = page.locator('.sign-spot button')
  await expect(signs.first()).toBeVisible({ timeout: 40_000 })
  const overlaps = () =>
    signs.evaluateAll((all) => {
      const r = all.map((e) => ({ text: e.textContent, ...e.getBoundingClientRect().toJSON() }))
      const hit = (a, b) =>
        a.width < 46 && b.width < 46
          ? Math.hypot(a.x - b.x, a.y - b.y) < 42
          : a.left < b.right - 2 && b.left < a.right - 2 && a.top < b.bottom - 2 && b.top < a.bottom - 2
      return r.flatMap((a, i) => r.slice(i + 1).filter((b) => hit(a, b)).map((b) => `${a.text} / ${b.text}`))
    })
  await expect.poll(overlaps, { timeout: 15_000 }).toEqual([])
  expect(await signs.count()).toBeGreaterThan(6)
  const wide = await signs.evaluateAll((all) => all.filter((e) => e.offsetWidth > 46).length)
  expect(wide > 0).toBe(!phone)
  await page.screenshot({ path: `e2e/screenshots/${testInfo.project.name}-signs.png` })
})

test('a phone has a short menu with the rest behind "More"', async ({ page }, testInfo) => {
  await signedIn(page, explorer())
  await expect(menu(page, 'My words')).toBeVisible()
  if (testInfo.project.name !== 'phone') {
    await expect(menu(page, 'More')).toBeHidden()
    await expect(menu(page, 'Card album')).toBeVisible()
    return
  }
  await expect(menu(page, 'Card album')).toBeHidden()
  await menu(page, 'More').click()
  await expect(card(page).getByRole('button', { name: /Card album|Speaking|Family quest/ })).toHaveCount(3)
  await card(page).getByRole('button', { name: 'Speaking' }).click()
  await page.getByRole('button', { name: 'Back to the island' }).click()
  await expect(page.locator('.island-card')).toHaveCount(0)
  await expect(menu(page, 'More')).toBeVisible()
})
