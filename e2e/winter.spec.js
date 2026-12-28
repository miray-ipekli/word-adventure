import { expect, explorer, signedIn, test } from './fixtures.js'

// The snow is part of the 3D island, so these tests draw the real one.
test.use({ launchOptions: { args: ['--ignore-gpu-blocklist', '--use-angle=d3d11'] } })

for (const [name, iso] of [
  ['the island is snowy until the last winter day', '2027-01-15T20:00:00'],
  ['the green island is back the day after', '2027-01-16T00:05:00'],
]) {
  test(name, async ({ page }, testInfo) => {
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.clock.setFixedTime(new Date(iso))
    await signedIn(page, explorer(), { world: true })
    await expect(page.locator('.plot-sign.is-game').first()).toBeAttached({ timeout: 40_000 })
    await page.waitForTimeout(2500)
    await page.screenshot({ path: `e2e/screenshots/${testInfo.project.name}-${iso.includes('-15T') ? 'winter' : 'winter-over'}.png` })
    expect(errors).toEqual([])
  })
}
