import { defineConfig } from '@playwright/test'
import { fileURLToPath } from 'node:url'
const root = fileURLToPath(new URL('../', import.meta.url))
const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Singapore', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()).replaceAll('-', '')
export default defineConfig({
  testDir: './e2e', fullyParallel: false, workers: 1, retries: 0,
  timeout: 40_000, expect: { timeout: 8000 },
  outputDir: `./evidence/${date}/R02/artifacts`,
  reporter: [['list'], ['json', { outputFile: fileURLToPath(new URL(`./evidence/${date}/R02/browser-report.json`, import.meta.url)) }]],
  use: { baseURL: 'http://127.0.0.1:5174', browserName: 'chromium', channel: process.env.OHW_BROWSER_CHANNEL || undefined, colorScheme: 'light', trace: 'off', screenshot: 'only-on-failure' },
  webServer: [
    { command: 'node --import tsx test/helpers/e2e-server.ts dev', url: 'http://127.0.0.1:5174', cwd: root, reuseExistingServer: false, timeout: 45_000 },
    { command: 'node --import tsx test/helpers/e2e-server.ts built', url: 'http://127.0.0.1:4311/health', cwd: root, reuseExistingServer: false, timeout: 45_000 },
  ],
})
