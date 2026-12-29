// Takes the pictures of the shop from the real 3D decorations: node scripts/decor-pictures.mjs
// All of them are in one file, six in a row, in the order of ALL_DECOR in src/lib/decor.js.
import { spawn } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { chromium } from '@playwright/test'

const PORT = 5194
const url = `http://localhost:${PORT}/scripts/decor-pictures.html`
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--port', PORT, '--strictPort'], { stdio: 'ignore' })
for (let i = 0; i < 60; i++) {
  try {
    await fetch(url)
    break
  } catch {
    await new Promise((r) => setTimeout(r, 200))
  }
}
const browser = await chromium.launch({ channel: 'chrome', args: ['--ignore-gpu-blocklist', '--use-angle=d3d11'] })
try {
  const page = await browser.newPage({ viewport: { width: 1152, height: 2112 } })
  page.on('pageerror', (e) => console.log('ERROR', e.message))
  await page.goto(url)
  await page.waitForFunction(() => window.done, null, { timeout: 40_000 })
  const webp = await page.evaluate(() => document.querySelector('canvas').toDataURL('image/webp', 0.86).split(',')[1])
  writeFileSync('src/assets/decor.webp', Buffer.from(webp, 'base64'))
  console.log('src/assets/decor.webp', Math.round((webp.length * 0.75) / 1024) + ' KB')
  if (process.argv[2]) {
    await page.addStyleTag({ content: 'body { background: #fffdf6 !important }' })
    await page.screenshot({ path: process.argv[2] })
  }
} finally {
  await browser.close()
  server.kill()
}
