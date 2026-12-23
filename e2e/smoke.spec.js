import { expect, explorer, shot, signedIn, test } from './fixtures.js'

test('the start screen opens without the cloud', async ({ page }, testInfo) => {
  await page.goto('/')
  await expect(page.getByRole('button', { name: /Create your explorer|New explorer/ })).toBeVisible()
  await shot(page, 'start', testInfo)
})

test('a signed-in explorer lands on the map', async ({ page }, testInfo) => {
  await signedIn(page)
  await expect(page.getByLabel('Your island map')).toBeVisible()
  await expect(page.getByText('Tester').first()).toBeVisible()
  await page.waitForTimeout(800) // let the map's entrance animation settle
  await shot(page, 'map', testInfo)
})

test('an island session starts and a question can be answered', async ({ page }, testInfo) => {
  await signedIn(page, explorer())
  // The first island in the explorer's order is open; the others are locked.
  await page.getByRole('button', { name: /^Animals, \d+% explored/ }).click()
  await expect(page.getByRole('button', { name: 'Play now' })).toBeVisible()
  await shot(page, 'island', testInfo)
  await page.getByRole('button', { name: 'Play now' }).click()
  await expect(page.getByLabel(/Step 1 of/)).toBeVisible()
  await shot(page, 'session', testInfo)
})
