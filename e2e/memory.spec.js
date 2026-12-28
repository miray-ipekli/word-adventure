import { ALL_ITEMS } from '../src/data/topics.js'
import { expect, explorer, shot, signedIn, test } from './fixtures.js'

const words = ALL_ITEMS.filter((w) => w.level === 'beginner' && w.kind === 'word' && ['animals', 'food'].includes(w.topic))
const cards = Object.fromEntries(
  words.map((w) => [w.id, { box: 2, due: Date.now() + 9e8, lapses: 0, right: 1, wrong: 0, focus: false, at: 1 }]),
)
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('word-adventure.cache.e2etest001')).data)
const card = (page, i) => page.locator('.memory-card').nth(i)

// Reads the board from the cards' hidden faces: [picture index, word index] for every pair.
async function pairsOf(page) {
  const faces = await page.locator('.memory-face').evaluateAll((els) =>
    els.map((el) => el.querySelector('strong')?.textContent.trim() ?? el.querySelector('img').src.split('/').pop()),
  )
  const { pictureFile, pictureOf } = await import('../src/data/pictures.js')
  return words
    .map((w) => [faces.indexOf(`${pictureFile(pictureOf(w))}.webp`), faces.indexOf(w.en)])
    .filter(([pic, en]) => pic >= 0 && en >= 0)
}

// Share of the picture's area that is really painted on the screen. The <img> can be loaded and
// have its size while the turned card still looks empty, so this looks at the pixels.
async function painted(page, i) {
  const png = (await card(page, i).locator('.word-picture').screenshot()).toString('base64')
  return page.evaluate(async (data) => {
    const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob())
    const ctx = new OffscreenCanvas(img.width, img.height).getContext('2d')
    ctx.drawImage(img, 0, 0)
    const px = ctx.getImageData(0, 0, img.width, img.height).data
    let n = 0
    for (let p = 0; p < px.length; p += 4) if (Math.abs(px[p] - px[0]) + Math.abs(px[p + 1] - px[1]) + Math.abs(px[p + 2] - px[2]) > 24) n++
    return n / (px.length / 4)
  }, png)
}

async function solve(page, count) {
  await expect(page.locator('.memory-card')).toHaveCount(count * 2)
  const pairs = await pairsOf(page)
  expect(pairs).toHaveLength(count)
  for (const [a, b] of pairs) {
    await card(page, a).click()
    await card(page, b).click()
  }
}

test('three growing rounds give points, XP and a record, and leave the boxes alone', async ({ page }, testInfo) => {
  await signedIn(page, explorer({ cards }))
  await page.locator('.map-shortcuts').getByRole('button', { name: 'Memory cards' }).click()
  await shot(page, 'memory-ready', testInfo)
  await page.getByRole('button', { name: 'Start' }).click()

  await expect(page.locator('.memory-card')).toHaveCount(8)
  // A wrong pair shows what the picture means, then turns back.
  const [[pic], [, other]] = await pairsOf(page)
  await card(page, pic).click()
  await card(page, other).click()
  await expect(page.locator('.is-missed')).toHaveCount(2)
  await expect(card(page, pic).locator('small')).toBeVisible()
  await page.waitForTimeout(400)
  expect(await painted(page, pic)).toBeGreaterThan(0.1)
  await shot(page, 'memory-miss', testInfo)
  await expect(page.locator('.is-open')).toHaveCount(0)

  await solve(page, 4)
  await expect(page.getByText('Round 1 done!')).toBeVisible()
  await expect(page.getByText('4 pairs in 5 moves')).toBeVisible()
  await shot(page, 'memory-between', testInfo)
  await page.getByRole('button', { name: 'Next round: 6 pairs' }).click()
  await solve(page, 6)
  await page.getByRole('button', { name: 'Next round: 8 pairs' }).click()
  await expect(page.locator('.memory-card')).toHaveCount(16)
  await page.waitForTimeout(1000)
  // The whole board fits on the screen.
  await expect(card(page, 15)).toBeInViewport({ ratio: 1 })
  await expect(card(page, 0)).toBeInViewport({ ratio: 1 })
  await solve(page, 8)
  await page.waitForTimeout(600)
  await shot(page, 'memory-board', testInfo)
  // No word is wider than its card.
  const cut = await page.locator('.memory-face strong').evaluateAll((els) => els.filter((e) => e.scrollWidth > e.parentElement.clientWidth).map((e) => e.textContent))
  expect(cut).toEqual([])

  await expect(page.getByText('New record!')).toBeVisible()
  await expect(page.locator('.stat-xp')).toContainText('+30')
  await shot(page, 'memory-done', testInfo)
  const after = await saved(page)
  expect(after.games.memory.best).toBe(180 + 5 * (7 + 12 + 16))
  expect(after.cards).toEqual(cards)
  await page.getByRole('button', { name: 'Back to the map' }).click()
  await expect(page.locator('.quest-memory')).toContainText('2 more mini games give XP today. Your record: 355')
  await expect(page.locator('.quest-dive')).toContainText('2 more mini games give XP today.')
})

test('every picture is there as soon as its card is turned, also on a slow connection', async ({ page }) => {
  await page.route('**/words/*.webp', async (route) => {
    await new Promise((r) => setTimeout(r, 1500))
    // From the disk: the dev server adds seconds of its own, more than the game waits for.
    await route.fulfill({ path: `public/words/${route.request().url().split('/').pop()}` })
  })
  await signedIn(page, explorer({ cards }))
  await page.locator('.quest-memory').getByRole('button').click()
  await page.getByRole('button', { name: 'Start' }).click()
  await expect(page.locator('.memory-card')).toHaveCount(8)
  const pictures = (await pairsOf(page)).map(([pic]) => pic)
  await page.evaluate(() => document.querySelectorAll('.memory-card').forEach((c) => c.classList.add('is-open')))
  await page.waitForTimeout(400) // the turn itself
  for (const i of pictures) expect(await painted(page, i), `card ${i}`).toBeGreaterThan(0.1)
})

test('without a connection the emoji takes the place of the picture', async ({ page }) => {
  await page.route('**/words/*.webp', (route) => route.abort())
  await signedIn(page, explorer({ cards }))
  await page.locator('.quest-memory').getByRole('button').click()
  await page.getByRole('button', { name: 'Start' }).click()
  await expect(page.locator('.memory-card')).toHaveCount(8)
  await expect(page.locator('.memory-face .word-emoji')).toHaveCount(4)
})

test('leaving keeps the finished round but not the open one', async ({ page }) => {
  await signedIn(page, explorer({ cards }))
  await page.locator('.quest-memory').getByRole('button').click()
  await page.getByRole('button', { name: 'Start' }).click()
  await solve(page, 4)
  await page.getByRole('button', { name: 'Next round: 6 pairs' }).click()
  await page.getByRole('button', { name: 'Leave the game' }).click()
  await expect(page.locator('.quest-memory')).toContainText('Your record: 80')
  expect(Object.values((await saved(page)).xpLog)).toHaveLength(1)
})

test('without enough words the button shows what is missing', async ({ page }) => {
  await signedIn(page, explorer())
  await page.locator('.map-shortcuts').getByRole('button', { name: 'Memory cards' }).click()
  await expect(page.locator('.quest-memory')).toBeInViewport({ ratio: 0.9 })
  await expect(page.locator('.quest-memory').getByRole('button')).toBeDisabled()
  await expect(page.locator('.memory-screen')).toHaveCount(0)
})

test('the longest words fit on the cards', async ({ page }, testInfo) => {
  const long = [...ALL_ITEMS].filter((w) => w.kind === 'word').sort((a, b) => b.en.length - a.en.length).slice(0, 30)
  const met = Object.fromEntries(long.map((w) => [w.id, Object.values(cards)[0]]))
  await signedIn(page, explorer({ cards: met, level: 'advanced', openIslands: { advanced: 1 } }))
  await page.locator('.quest-memory').getByRole('button').click()
  await page.getByRole('button', { name: 'Start' }).click()
  await expect(page.locator('.memory-card')).toHaveCount(8)
  await page.evaluate(() => {
    document.querySelector('.memory-board').className = 'memory-board pairs-8' // the narrowest cards
    document.querySelectorAll('.memory-card').forEach((c) => c.classList.add('is-open'))
  })
  await page.waitForTimeout(800)
  await shot(page, 'memory-long', testInfo)
  const cut = await page.locator('.memory-face strong').evaluateAll((els) => els.filter((e) => e.scrollWidth > e.parentElement.clientWidth || e.scrollHeight > e.parentElement.clientHeight).map((e) => e.textContent))
  expect(cut).toEqual([])
})
