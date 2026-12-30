import { ALL_ITEMS } from '../src/data/topics.js'
import { card, expect, explorer, sign, signedIn, test } from './fixtures.js'

test.use({ launchOptions: { args: ['--ignore-gpu-blocklist', '--use-angle=d3d11'] } })

const words = ALL_ITEMS.filter((w) => w.level === 'beginner' && w.kind === 'word').slice(0, 12)
const cards = Object.fromEntries(words.map((w) => [w.id, { box: 2, due: Date.now() + 9e8, lapses: 0, right: 1, wrong: 0, focus: false, at: 1 }]))

// How far the castle moves on the screen when the map is dragged; `during` happens while the finger is down.
async function drag(page, dx, during) {
  const castle = sign(page, 'Castle')
  const x = async () => (await castle.boundingBox()).x
  const { width } = page.viewportSize()
  const from = await x()
  const at = { x: width / 2, y: 330 }
  const phone = await page.evaluate(() => navigator.maxTouchPoints > 0)
  const cdp = await page.context().newCDPSession(page)
  const touch = (type, px) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: px, y: at.y }] })
  const go = async (a, b) => {
    for (let i = 1; i <= 5; i++) await (phone ? touch('touchMove', at.x + a + ((b - a) * i) / 5) : page.mouse.move(at.x + a + ((b - a) * i) / 5, at.y))
  }
  if (phone) await touch('touchStart', at.x)
  else {
    await page.mouse.move(at.x, at.y)
    await page.mouse.down()
  }
  await go(0, dx / 2)
  await during?.()
  await go(dx / 2, dx)
  if (phone) await touch('touchEnd')
  else await page.mouse.up()
  await page.waitForTimeout(900)
  return (await x()) - from
}
const start = async (page) => {
  // a touch whose end nobody hears, like Safari does it now and then
  await page.addInitScript(() => window.addEventListener('pointerup', (e) => window.__deaf && e.stopImmediatePropagation(), true))
  await signedIn(page, explorer({ light: 'day', cards }), { world: true })
  await expect(sign(page, 'Castle')).toBeVisible({ timeout: 40_000 })
  await page.waitForTimeout(3000)
}

test('the map still moves after the screen changed while a finger was on it', async ({ page }) => {
  test.setTimeout(90_000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await start(page)
  expect(await drag(page, -60)).toBeLessThan(-25)
  await drag(page, 60, async () => {
    await sign(page, 'Castle').evaluate((b) => b.click())
    await expect(card(page)).toBeVisible()
    await page.waitForTimeout(200)
  })
  await page.getByRole('button', { name: 'Close' }).click()
  expect(await drag(page, -60)).toBeLessThan(-25)
  // the end of a touch that never arrives
  await drag(page, 60, () => page.evaluate(() => (window.__deaf = true)))
  await page.evaluate(() => (window.__deaf = false))
  await drag(page, -60)
  expect(await drag(page, 60)).toBeGreaterThan(25)
  expect(errors).toEqual([])
})

test('after a lesson the map moves, also when it is touched while the camera flies back', async ({ page }) => {
  test.setTimeout(120_000)
  await start(page)
  for (let i = 0; i < 2; i++) {
    await sign(page, 'Farm').click()
    await card(page).getByRole('button', { name: 'Start the lesson' }).click()
    await page.waitForTimeout(2500)
    await page.getByRole('button', { name: 'Leave the adventure' }).click()
    await sign(page, 'Castle').waitFor()
    await drag(page, -40) // too early on purpose
    await page.waitForTimeout(2500)
    expect(await drag(page, -60)).toBeLessThan(-25)
    expect(await drag(page, 60)).toBeGreaterThan(25)
  }
})

test('the sea is ready before the dive: nothing has to be made on the way in or out', async ({ page }) => {
  test.setTimeout(90_000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await start(page)
  const programs = () => page.evaluate(() => window.__island.programs)
  await page.waitForTimeout(4000)
  const before = await programs()
  await sign(page, 'Dive').click()
  await expect(page.getByRole('button', { name: 'Dive!' })).toBeVisible()
  await page.waitForTimeout(2500)
  await page.getByRole('button', { name: 'Leave the dive' }).click()
  await expect(sign(page, 'Castle')).toBeVisible()
  await page.waitForTimeout(2500)
  // it was 17 more when the island was drawn once in the fog of the sea
  expect((await programs()) - before).toBeLessThan(6)
})

test('a lost picture comes back by itself, and the map moves', async ({ page }) => {
  test.setTimeout(90_000)
  await start(page)
  const lose = () => page.evaluate(() => document.querySelector('.island-trial canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext())
  await page.evaluate(() => (document.querySelector('.island-trial canvas').id = 'old'))
  await lose()
  await expect(page.locator('#old')).toHaveCount(0)
  await expect(sign(page, 'Castle')).toBeVisible({ timeout: 30_000 })
  await page.waitForTimeout(3000)
  expect(await page.evaluate(() => document.querySelector('.island-trial canvas').getContext('webgl2').isContextLost())).toBe(false)
  expect(await drag(page, -60)).toBeLessThan(-25)
  // a device that loses it again and again gets the plain island
  await lose()
  await expect(sign(page, 'Castle')).toBeHidden()
  await expect(sign(page, 'Castle')).toBeVisible({ timeout: 30_000 })
  await lose()
  await expect(page.locator('.flat-island')).toBeVisible()
})
