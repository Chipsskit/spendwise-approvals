import { defineConfig, devices } from '@playwright/test'
import { defineBddConfig } from 'playwright-bdd'

const PORT = 4173
const isCI = Boolean(process.env.CI)

// Feature files become ordinary Playwright tests in .features-gen (see `bddgen` in package.json).
const journeys = defineBddConfig({
  features: 'e2e/features/*.feature',
  steps: ['e2e/fixtures.ts', 'e2e/steps/*.ts'],
})

export default defineConfig({
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  reporter: isCI
    ? [['github'], ['html', { open: 'never' }]]
    : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: 'en-IN',
    timezoneId: 'Asia/Kolkata',
    trace: 'retain-on-failure',
    // Only needed on a machine where `npx playwright install` is not possible.
    launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined },
  },
  projects: [
    { name: 'journeys', testDir: journeys, use: { ...devices['Desktop Chrome'] } },
    {
      name: 'desktop',
      testDir: 'e2e/specs',
      testIgnore: /phone/,
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'phone',
      testDir: 'e2e/specs',
      testMatch: /phone|accessibility/,
      use: { ...devices['Pixel 7'] },
    },
  ],
  // The production build, not the dev server: it has the real bundles and the real security headers.
  webServer: {
    command: `npm run build && npm run preview -- --port ${PORT} --strictPort`,
    port: PORT,
    reuseExistingServer: !isCI,
    timeout: 120_000,
  },
})
