import { ALL_ITEMS, islandContent } from '../src/data/topics.js'
import { expect, explorer, quest, sign, signedIn, test } from './fixtures.js'

const words = ALL_ITEMS.filter((w) => w.topic === 'animals' && w.level === 'beginner' && w.kind === 'word').slice(0, 12)
const cards = Object.fromEntries(words.map((w) => [w.id, { box: 3, due: 1, lapses: 0, right: 2, wrong: 0, focus: false, at: 1 }]))

// Notes what is read instead of reading it.
const listening = (page) =>
  page.addInitScript(() => {
    window.__said = []
    speechSynthesis.speak = (u) => {
      window.__said.push(u.text)
      setTimeout(() => u.onend?.(), 20)
    }
  })
const said = (page) => page.evaluate(() => window.__said.splice(0))

// Box 3 asks for the word in the gap, and a miss there brings the word back as Turkish to English.
test('the English is read aloud after the answer: the word, or the whole sentence of a gap', async ({ page }) => {
  await listening(page)
  await signedIn(page, explorer({ cards }))
  await quest(page, /^Review/)
  const seen = new Set()
  for (let i = 0; i < 12 && seen.size < 2; i++) {
    await expect(page.locator('.option').first()).toBeEnabled()
    const gap = (await page.locator('.gap-sentence').count()) > 0
    const silent = gap || (await page.locator('.q-prompt .word-tr').count()) > 0
    if (silent) {
      await page.waitForTimeout(400)
      await page.evaluate(() => (window.__said = []))
    }
    // The gaps are answered wrong, the rest as it comes: the right English is read either way.
    const hint = gap ? await page.locator('.q-prompt .muted').textContent() : ''
    const right = words.find((w) => hint.endsWith(': ' + w.tr))
    const options = await page.locator('.option').allTextContents()
    await page.locator('.option').nth(right ? options.findIndex((o) => o.slice(1) !== right.en) : 0).click()
    if (silent) {
      expect(await page.evaluate(() => window.__said)).toEqual([])
      const en = await page.locator('.feedback-word b').textContent()
      const word = words.find((w) => w.en === en)
      await expect.poll(() => page.evaluate(() => window.__said)).toEqual([gap ? word.ex : word.en])
      seen.add(gap ? 'gap' : 'reverse')
    }
    await page.getByRole('button', { name: 'Continue' }).click()
  }
  expect([...seen].sort()).toEqual(['gap', 'reverse'])
})

const only = (list, box) => Object.fromEntries(list.map((w) => [w.id, { box, due: 1, lapses: 0, right: 2, wrong: 0, focus: false, at: 1 }]))
const phrases = ALL_ITEMS.filter((w) => w.topic === 'animals' && w.level === 'beginner' && w.kind === 'phrase').slice(0, 4)

test('letters, words to put in order and typing are read after the answer too', async ({ page }) => {
  await listening(page)
  // the first question of a session: letter tiles for a word, word tiles for a phrase
  await signedIn(page, explorer({ cards: { ...only(words.slice(0, 1), 4), ...only(phrases.slice(0, 1), 4) } }))
  await quest(page, /^Review/)
  for (let i = 0; i < 2; i++) {
    const order = (await page.locator('.order-answer').count()) > 0
    await said(page)
    for (let n = await page.locator('.build-tiles .tile').count(); n > 0; n--) await page.locator('.build-tiles .tile:enabled').first().click()
    await expect.poll(() => page.evaluate(() => window.__said)).toEqual([order ? phrases[0].ex : words[0].en])
    await page.getByRole('button', { name: 'Continue' }).click()
  }
})

test('a typed word is read after the answer', async ({ page }) => {
  await listening(page)
  const word = ALL_ITEMS.find((w) => w.topic === 'animals' && w.level === 'intermediate' && w.kind === 'word' && !w.easy)
  await signedIn(page, explorer({ level: 'intermediate', openIslands: { beginner: 1, intermediate: 1 }, cards: only([word], 4) }))
  await quest(page, /^Review/)
  await said(page)
  await page.locator('#type-answer').fill('x')
  await page.getByRole('button', { name: 'Check' }).click()
  await expect.poll(() => page.evaluate(() => window.__said)).toEqual([word.en])
})

test('a sentence built from the story is read afterwards', async ({ page }) => {
  await listening(page)
  const all = ALL_ITEMS.filter((w) => w.topic === 'animals' && w.level === 'beginner')
  const known = Object.fromEntries(all.map((w) => [w.id, { box: 5, due: Date.now() + 9e8, lapses: 0, right: 3, wrong: 0, focus: false, at: 1 }]))
  await signedIn(page, explorer({ cards: known }))
  await sign(page, 'Farm').click()
  await page.getByRole('button', { name: 'Listen to the story' }).click()
  await page.getByRole('button', { name: /I read it/ }).click()
  const { story } = islandContent('animals', 'beginner')
  for (let i = 0; i < story.questions.length; i++) {
    await page.locator('.option').first().click()
    await page.getByRole('button', { name: 'Continue' }).click()
  }
  await said(page)
  for (let n = await page.locator('.build-tiles .tile').count(); n > 0; n--) await page.locator('.build-tiles .tile:enabled').first().click()
  await expect.poll(() => page.evaluate(() => window.__said)).toEqual([story.build[0]])
})
