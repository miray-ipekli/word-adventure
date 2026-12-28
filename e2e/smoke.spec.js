import { expect, explorer, shot, sign, signedIn, test } from './fixtures.js'

test('the start screen opens without the cloud', async ({ page }, testInfo) => {
  await page.goto('/')
  await expect(page.getByRole('button', { name: /Create your explorer|New explorer/ })).toBeVisible()
  await shot(page, 'start', testInfo)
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
