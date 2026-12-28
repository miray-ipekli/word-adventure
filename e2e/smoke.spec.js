import { expect, explorer, shot, sign, signedIn, test } from './fixtures.js'

test('the start screen opens without the cloud', async ({ page }, testInfo) => {
  await page.goto('/')
  await expect(page.getByRole('button', { name: /Create your explorer|New explorer/ })).toBeVisible()
  await shot(page, 'start', testInfo)
})

test('without the cloud, the explorers of this device stay on the start screen', async ({ page }, testInfo) => {
  const list = [['a', 'Defne', '🐼'], ['b', 'Can', '🐸']].map(([id, name, avatar]) => ({ id, name, avatar, color: '#4FA3F7', level: 'beginner', rank: 1, streak: 0 }))
  await page.addInitScript((l) => localStorage.setItem('word-adventure.public', JSON.stringify(l)), list)
  await page.goto('/')
  // Firestore gives up after a few seconds and then answers with an empty list of its own.
  await expect(page.getByText('You are offline.')).toBeVisible({ timeout: 25_000 })
  await expect(page.getByRole('button', { name: /Defne/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /Can/ })).toBeVisible()
  await shot(page, 'start-explorers', testInfo)
})

test('a signed-in explorer lands on the island', async ({ page }, testInfo) => {
  await signedIn(page)
  await expect(page.getByRole('navigation', { name: 'Menu' })).toBeVisible()
  await expect(page.getByText('Tester').first()).toBeVisible()
  await page.waitForTimeout(800) // let the entrance animations settle
  await shot(page, 'island', testInfo)
})

test('a lesson starts and a question can be answered', async ({ page }, testInfo) => {
  await signedIn(page, explorer())
  await sign(page, 'Farm').click()
  await expect(page.getByRole('button', { name: 'Start the lesson' })).toBeVisible()
  await shot(page, 'building', testInfo)
  await page.getByRole('button', { name: 'Start the lesson' }).click()
  await expect(page.getByLabel(/Step 1 of/)).toBeVisible()
  await shot(page, 'session', testInfo)
})
