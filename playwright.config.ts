import { defineConfig } from '@playwright/test'

// Set KOHRA_URL to the HTTPS game address to exercise Classic and Road trip
// against a deployed stack instead of a local preview.
const cloud = process.env.KOHRA_URL
export default defineConfig({
  testDir: './tests/browser',
  testMatch: cloud ? /(cloud|trip)\.spec\.ts/ : /(drive|trip)\.spec\.ts/,
  workers: 1,
  timeout: 100000,
  expect: { timeout: 12000 },
  use: {
    baseURL: cloud ?? 'http://127.0.0.1:4488',
    viewport: { width: 880, height: 560 },
    launchOptions: {
      executablePath: process.env.CHROMIUM_PATH,
      args: ['--enable-unsafe-swiftshader'],
    },
    screenshot: 'only-on-failure',
  },
  webServer: cloud
    ? undefined
    : {
        env: { KOHRA_REVIEW_ARN: '' },
        command: 'npm run start -- --host 127.0.0.1 --port 4488 --strictPort',
        url: 'http://127.0.0.1:4488',
        timeout: 25000,
      },
})
