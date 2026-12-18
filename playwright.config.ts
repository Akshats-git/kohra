import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: './tests/browser',
  workers: 1,
  timeout: 100000,
  expect: { timeout: 12000 },
  use: {
    baseURL: 'http://127.0.0.1:4488',
    viewport: { width: 880, height: 560 },
    launchOptions: {
      executablePath: process.env.CHROMIUM_PATH,
      args: ['--enable-unsafe-swiftshader'],
    },
    screenshot: 'only-on-failure',
  },
  webServer: {
    env: { KOHRA_REVIEW_ARN: '' },
    command: 'npm run start -- --host 127.0.0.1 --port 4488 --strictPort',
    url: 'http://127.0.0.1:4488',
    timeout: 25000,
  },
})
