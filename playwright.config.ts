import { defineConfig } from '@playwright/test'

/** Measures time, so nothing may run beside it */
const SPEED = /live-speed/

const isProd = !!process.env.E2E_PROD

export default defineConfig({
  testDir: 'e2e',
  // The dev server compiles each page on its first visit
  timeout: 90_000,
  expect: { timeout: 20_000 },
  workers: 2,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:3100',
    channel: 'msedge',
    locale: 'ro-RO',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'ecran', testIgnore: SPEED, use: { viewport: { width: 1280, height: 800 } } },
    { name: 'telefon', testIgnore: SPEED, use: { viewport: { width: 390, height: 844 }, hasTouch: true } },
    // Alone by itself: `npx playwright test --project=viteza --no-deps`, on a finished build
    { name: 'viteza', testMatch: SPEED, workers: 1, dependencies: ['ecran', 'telefon'] },
  ],
  webServer: {
    command: isProd ? 'npm run build && npx next start -p 3100' : 'npx next dev -p 3100',
    url: 'http://localhost:3100',
    reuseExistingServer: !isProd,
    timeout: 300_000,
  },
})
