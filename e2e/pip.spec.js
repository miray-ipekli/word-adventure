import { ALL_ITEMS } from '../src/data/topics.js'
import { expect, explorer, shot, signedIn, test } from './fixtures.js'

const DAY = 24 * 60 * 60 * 1000
const wordsOf = (level) => ALL_ITEMS.filter((w) => w.level === level && w.kind === 'word')

// `n` cards that are already strong (box 5) and not due for days.
function strongCards(level, n, skip = 0) {
  const later = Date.now() + 5 * DAY
  return Object.fromEntries(
    wordsOf(level)
      .slice(skip, skip + n)
      .map((w) => [w.id, { box: 5, due: later, lapses: 0, right: 4, wrong: 0, focus: false, at: Date.now() - DAY }]),
  )
}

for (const [stage, strong] of [
  ['egg', 0],
  ['chick', 3],
  ['young', 25],
  ['captain', 80],
]) {
  test(`Pip shows as ${stage} on the map with ${strong} strong words`, async ({ page }, testInfo) => {
    await signedIn(page, explorer({ cards: strongCards('beginner', strong) }))
    const card = page.locator('.pip-card')
    await expect(card.locator(`.parrot.stage-${stage}`)).toBeVisible()
    await card.getByRole('button').click() // tap Pip: a hop and a tip
    await expect(card.locator('.pip-bubble')).toBeVisible()
    await shot(page, `pip-map-${stage}`, testInfo)
  })
}

test('right answers send coins to the counter and three in a row set off a combo', async ({ page }, testInfo) => {
  await signedIn(page, explorer())
  await page.getByRole('button', { name: /^Animals, \d+% explored/ }).click()
  await page.getByRole('button', { name: 'Play now' }).click()
  await expect(page.locator('.pip-perch .parrot')).toBeVisible()
  await shot(page, 'pip-session-start', testInfo)

  const words = ALL_ITEMS.filter((w) => w.topic === 'animals' && w.level === 'beginner')
  let combo = false
  for (let i = 0; i < 14 && !combo; i++) {
    const discover = page.getByRole('button', { name: 'Got it!' })
    const cont = page.getByRole('button', { name: 'Continue' })
    if (await cont.isVisible()) {
      await cont.click()
      continue
    }
    if (await discover.isVisible()) {
      await discover.click()
      continue
    }
    // A "meaning" question: the English word is shown, pick its Turkish meaning.
    const en = (await page.locator('.q-panel .word-xl').first().textContent())?.trim()
    const word = words.find((w) => w.en === en)
    await page.locator('.q-panel .option', { hasText: word.tr }).first().click()
    if (await page.locator('.coin-flying').count()) await shot(page, 'pip-coins', testInfo)
    if (await page.locator('.combo-burst').isVisible()) {
      combo = true
      await page.waitForTimeout(250)
      await shot(page, 'pip-combo', testInfo)
    }
  }
  expect(combo, 'reached a 3× combo').toBe(true)
  await expect(page.locator('.session-xp')).not.toHaveText('0')
})

test('Pip hatches when the third word becomes strong in a session', async ({ page }, testInfo) => {
  const [due] = wordsOf('intermediate').slice(10, 11)
  const cards = {
    ...strongCards('intermediate', 2),
    [due.id]: { box: 4, due: Date.now() - 1000, lapses: 0, right: 3, wrong: 0, focus: false, at: Date.now() - 2 * DAY },
  }
  await signedIn(page, explorer({ level: 'intermediate', openIslands: { intermediate: 1 }, cards }))
  await expect(page.locator('.pip-card .parrot.stage-egg')).toBeVisible()
  await page.getByRole('button', { name: 'Review 1 word' }).click()
  // Box 4 for intermediate explorers: type the English word.
  await page.locator('.type-form input').fill(due.en)
  await page.locator('.type-form input').press('Enter')
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByText('Pip hatched!')).toBeVisible()
  await expect(page.locator('.pip-grew .parrot.stage-chick')).toBeVisible()
  await page.waitForTimeout(900)
  await shot(page, 'pip-hatched', testInfo)
})
