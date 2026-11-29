// Playwright configuration for parity browser acceptance (F5 onward). Separate from playwright.config.ts so that
// the smoke/benchmark selection there cannot hide parity specs. Discovery is explicit: e2e/parity/**/*.spec.ts.
import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  testMatch: 'parity/**/*.spec.ts',
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    // Default is the proxied app from `pnpm start`; PARITY_BASE_URL selects another served build.
    baseURL: process.env.PARITY_BASE_URL ?? 'http://localhost:8080',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium-parity',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
})
