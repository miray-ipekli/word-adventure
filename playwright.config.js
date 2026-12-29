import { defineConfig, devices } from '@playwright/test'

// Browser tests: they play the game in the Chrome installed on this computer and save screenshots.
// Every request to Firestore is blocked (see e2e/fixtures.js), so the tests never touch the live database.
// Run with `npm run e2e`. Screenshots land in e2e/screenshots/ (not committed).
const PORT = 5179

export default defineConfig({
  testDir: 'e2e',
  outputDir: 'e2e/results',
  // The tests play the built game, like the live site. The dev server sends 150 files for every start, and on a
  // busy computer the island then came too late for the tests.
  workers: 1,
  // The first phone test after the desktop ones can be slow on this machine.
  timeout: 60_000,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${PORT}`,
    channel: 'chrome',
    locale: 'en-US',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1280, height: 800 } } },
    { name: 'phone', use: { ...devices['Pixel 7'], channel: 'chrome' } },
  ],
  // Its own port, so it never clashes with a `npm run dev` that is already open.
  webServer: {
    command: `npx vite build --mode e2e --outDir node_modules/.e2e --emptyOutDir && npx vite preview --outDir node_modules/.e2e --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    // A build or server that fails to start still times out.
    stdout: 'ignore',
    stderr: 'ignore',
    timeout: 120_000,
  },
})
