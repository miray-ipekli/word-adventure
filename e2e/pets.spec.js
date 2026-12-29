import { ALL_ITEMS } from '../src/data/topics.js'
import { card, expect, explorer, menu, SETTLED, shot, signedIn, test } from './fixtures.js'

test.use({ launchOptions: { args: ['--ignore-gpu-blocklist', '--use-angle=d3d11'] } })

const words = ALL_ITEMS.filter((w) => w.level === 'beginner' && w.kind === 'word').slice(0, 20)
const cards = Object.fromEntries(words.map((w) => [w.id, { box: 2, due: Date.now() + 9e8, lapses: 0, right: 1, wrong: 0, focus: false, at: 1 }]))
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('word-adventure.cache.e2etest001')).data)
const animal = (kind, x, z) => ({ kind, price: 0, at: 1, x, z, turn: 0, out: true, moved: 1 })
const village = (decor, fed) => ({ at: 1, from: 0, wild: SETTLED, built: { animals: { at: 2, price: 0, plot: 'p1' } }, decor, ...(fed ? { fed } : {}) })

async function answer(page, right) {
  const asked = page.locator('.meal-word strong')
  const [text, from] = [(await asked.textContent()).trim(), await asked.getAttribute('lang')]
  const to = from === 'en' ? 'tr' : 'en'
  const good = words.filter((w) => w[from] === text).map((w) => w[to])
  const texts = await page.locator('.meal-choice').allTextContents()
  await page.locator('.meal-choice').nth(texts.findIndex((x) => good.includes(x) === right)).click()
  return text
}
const bites = (page, n) => expect(page.getByRole('img', { name: `${n} of 3 bites` })).toBeVisible()

test('an animal is fed with three right answers, a wrong one is asked again', async ({ page }, testInfo) => {
  await signedIn(page, explorer({ cards, village: village({ c: animal('cat', 2, 4), d: animal('dog', -2, 4) }, { c: { '2026-01-01': 2, '2026-01-02': 2 } }) }))
  const purse = page.locator('.island-purse')
  await expect(purse).toHaveText(/^4/)
  await menu(page, 'Quests').click()
  await expect(card(page)).toContainText('2 animals are hungry.')
  await card(page).getByRole('button', { name: 'Feed it' }).click()
  await expect(card(page)).toContainText('Feeding time: cat')
  await expect(page.locator('.meal-choice')).toHaveCount(3)
  await expect(page.locator('.meal-word .word-picture')).toHaveCount(0) // no hint in the question
  const missed = await answer(page, false)
  await expect(card(page)).toContainText('Not quite.')
  await expect(page.locator('.meal-choice.is-right')).toHaveCount(1)
  await shot(page, 'meal-wrong', testInfo)
  await expect(page.locator('.meal-choice.is-right')).toHaveCount(0, { timeout: 5000 })
  await bites(page, 0)
  const again = words.find((w) => w.en === missed || w.tr === missed)
  expect([again.en, again.tr]).toContain((await page.locator('.meal-word strong').textContent()).trim())
  await answer(page, true)
  await bites(page, 1)
  await answer(page, true)
  await bites(page, 2)
  await answer(page, true)
  await expect(card(page)).toContainText('It has grown!')
  await expect(card(page)).toContainText('Young · 7 more meals until it grows.')
  await expect(purse).toHaveText(/^16/) // 2 for the meal and 10 for growing
  const p = await saved(page)
  expect(Object.keys(p.village.fed.c)).toHaveLength(3)
  expect(p.cards).toEqual(cards) // the boxes of the words do not move
  await card(page).getByRole('button', { name: 'Feed the next one: dog' }).click()
  await expect(card(page)).toContainText('Feeding time: dog')
  await page.getByRole('button', { name: 'Close' }).click()
  await menu(page, 'Quests').click()
  await expect(card(page)).toContainText('1 animal is hungry.') // leaving early feeds nobody
})

test('in 3D: a hungry animal asks for food and is quiet when it is full', async ({ page }, testInfo) => {
  test.setTimeout(120_000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await signedIn(page, explorer({ cards, village: village({ r: animal('rabbit', 2, 4) }) }), { world: true })
  const asks = page.getByRole('button', { name: 'Feed it: rabbit' })
  await asks.click({ timeout: 40_000 })
  await expect(card(page)).toContainText('Feeding time: rabbit')
  await page.waitForTimeout(800)
  await shot(page, 'meal-3d', testInfo)
  for (let i = 1; i <= 3; i++) {
    await answer(page, true)
    if (i < 3) await bites(page, i)
  }
  await expect(card(page)).toContainText('Yum! Thank you!')
  await expect(card(page)).toContainText('Baby · 2 more meals until it grows.')
  await page.getByRole('button', { name: 'Close' }).click()
  await expect(asks).toHaveCount(0)
  expect(errors).toEqual([])
})

test('in 3D: a new animal gets a name, which can be changed', async ({ page }, testInfo) => {
  test.setTimeout(120_000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await signedIn(page, explorer({ cards, village: village({}), xpLog: { old: { total: 500, days: {} } } }), { world: true })
  await menu(page, 'Decorate').click({ timeout: 40_000 })
  await page.getByRole('button', { name: 'Animals', exact: true }).click()
  await card(page).getByRole('button', { name: /^cat/ }).click()
  await page.getByRole('button', { name: 'Put it here' }).click()
  await expect(card(page)).toContainText('What is its name?')
  await expect(card(page).getByRole('button', { name: 'Save' })).toBeDisabled()
  await card(page).getByRole('button', { name: 'Pamuk' }).click()
  await page.waitForTimeout(500)
  await shot(page, 'pet-name', testInfo)
  await card(page).getByRole('button', { name: 'Save' }).click()
  await expect(card(page).locator('.pet-called')).toContainText('Pamuk')
  await card(page).getByRole('button', { name: 'Change the name' }).click()
  await page.getByRole('textbox', { name: 'Name of the animal' }).fill('  Kaptan Çizme  ')
  await page.keyboard.press('Enter')
  await expect(card(page).locator('.pet-called')).toContainText('Kaptan Çiz')
  await page.getByRole('button', { name: 'Close' }).click()
  await menu(page, 'Quests').click()
  await expect(card(page)).toContainText(/Kaptan Çiz\S* is hungry\./)
  await card(page).getByRole('button', { name: 'Feed it' }).click()
  await expect(card(page)).toContainText('Feeding time: Kaptan')
  const { pets, decor } = (await saved(page)).village
  expect(Object.keys(pets)).toEqual(Object.keys(decor))
})
