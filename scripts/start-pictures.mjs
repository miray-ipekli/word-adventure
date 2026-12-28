// Takes the pictures of the finished island that stand behind the start screen. Run it again when the
// island looks different: npm run build && node scripts/start-pictures.mjs
// It plays as a made-up explorer in a fresh browser with the cloud cut off, so nothing is saved.
import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from '@playwright/test'
import { BUILDINGS } from '../src/island/buildings.js'
import { REGIONS } from '../src/lib/village.js'

const PORT = 5195
const OUT = 'src/assets/start'
const dir = process.argv[2] ?? 'dist'
const plots = REGIONS.flatMap((r) => r.plots)
const built = Object.fromEntries(Object.keys(BUILDINGS).map((id, i) => [id, { at: i + 1, price: 0, plot: plots[i] }]))
const explorer = { id: 'picture', name: 'P', avatar: '🦊', color: '#4FA3F7', level: 'beginner', topics: Object.keys(BUILDINGS).slice(0, 5), lang: 'en', dailyGoal: 50, settingsAt: 1, cards: {}, custom: [], removed: {}, xpLog: {}, islands: {}, openIslands: { beginner: 1 }, starred: {}, createdAt: 1, village: { at: 1, from: 0, built } }

const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--outDir', dir, '--port', PORT, '--strictPort'], { stdio: 'ignore' })
const url = `http://localhost:${PORT}/`
for (let i = 0; i < 50; i++) {
  try {
    await fetch(url)
    break
  } catch {
    await new Promise((r) => setTimeout(r, 200))
  }
}
const browser = await chromium.launch({ channel: 'chrome', args: ['--ignore-gpu-blocklist', '--use-angle=d3d11', '--mute-audio'] })
try {
  mkdirSync(OUT, { recursive: true })
  for (const [season, date] of [['winter', '2027-01-01T12:00:00'], ['summer', '2027-06-01T12:00:00']])
    for (const [shape, width, height] of [['wide', 1920, 1200], ['tall', 900, 1700]]) {
      const context = await browser.newContext({ viewport: { width, height } })
      await context.route(/firestore\.googleapis\.com/, (r) => r.abort())
      await context.addInitScript((p) => {
        localStorage.setItem('word-adventure.prefs', JSON.stringify({ sound: false, music: false, deviceId: 'picture' }))
        localStorage.setItem('word-adventure.session', JSON.stringify({ id: p.id, key: 'k' }))
        localStorage.setItem('word-adventure.cache.' + p.id, JSON.stringify({ key: 'k', data: p, pending: false, isNew: true }))
      }, explorer)
      const page = await context.newPage()
      await page.clock.setFixedTime(new Date(date))
      await page.goto(url)
      await page.locator('.plot-sign.is-game').first().waitFor({ state: 'attached', timeout: 40_000 })
      await page.waitForTimeout(3000) // the camera arrives
      await page.addStyleTag({ content: '.island-top, .island-dock, .island-card, .plot-sign, .island-level { visibility: hidden !important }' })
      const png = (await page.screenshot()).toString('base64')
      const webp = await page.evaluate(async (data) => {
        const img = new Image()
        img.src = 'data:image/png;base64,' + data
        await img.decode()
        const c = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height })
        c.getContext('2d').drawImage(img, 0, 0)
        return c.toDataURL('image/webp', 0.82).split(',')[1]
      }, png)
      const file = `${OUT}/${season}-${shape}.webp`
      writeFileSync(file, Buffer.from(webp, 'base64'))
      console.log(file, Math.round((webp.length * 0.75) / 1024) + ' KB')
      await context.close()
    }
} finally {
  await browser.close()
  server.kill()
}
