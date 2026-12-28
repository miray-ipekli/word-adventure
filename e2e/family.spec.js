import { todayKey } from '../src/lib/progress.js'
import { weekOf } from '../src/lib/family.js'
import { expect, explorer, menu, shot, signedIn, test } from './fixtures.js'

const week = weekOf()
const xp = (n) => ({ xpLog: { e2edevice1: { total: n, days: { [todayKey()]: n } } } })
const card = (id, name, avatar, color, n) => ({ id, name, avatar, color, level: 'beginner', rank: 1, streak: 1, weeks: { [week]: n }, wins: [] })

// Firestore is cut off in these tests, so the shared list is handed to the game by swapping
// watchProfiles in the module the dev server sends.
async function withFamily(page, cards) {
  await page.route('**/src/lib/cloud.js*', async (route) => {
    const res = await route.fetch()
    const code = (await res.text()).replace('export function watchProfiles(', 'export function watchProfiles(onList) { setTimeout(() => onList(' + JSON.stringify(cards) + '), 50); return () => {} }\nfunction unusedWatch(')
    await route.fulfill({ response: res, body: code })
  })
}

test('the family reaches the goal together and finds a treasure once', async ({ page }, testInfo) => {
  await withFamily(page, [card('e2etest001', 'Tester', '🦊', '#4FA3F7', 90), card('b', 'Defne', '🐼', '#FF7EB6', 180), card('c', 'Can', '🐸', '#7BD389', 0)])
  await signedIn(page, explorer(xp(130)))
  await expect(page.getByText('You did it together!')).toBeVisible()
  await expect(page.locator('.family-pieces .is-found')).toHaveCount(1)
  await page.waitForTimeout(700)
  await shot(page, 'family-won', testInfo)
  await page.getByRole('button', { name: 'Hooray!' }).click()
  await expect(page.locator('.family-total')).toHaveText('310 / 300 XP')
  await expect(page.locator('.family-members li')).toHaveCount(2)
  await page.locator('.quest-family').scrollIntoViewIfNeeded()
  await shot(page, 'family-island', testInfo)
  await page.waitForTimeout(500)
  await page.reload()
  await menu(page, 'Family quest').click()
  await expect(page.getByText('Family treasures: 1')).toBeVisible()
  await page.waitForTimeout(500)
  await expect(page.getByText('You did it together!')).toHaveCount(0)
})

test('offline, this explorer alone does not win the week for the family', async ({ page }) => {
  await signedIn(page, explorer(xp(500)))
  await menu(page, 'Family quest').click()
  await expect(page.locator('.family-total')).toHaveText('500 / 150 XP')
  await page.waitForTimeout(500)
  await expect(page.getByText('You did it together!')).toHaveCount(0)
})
