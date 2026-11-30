import { defineConfig } from '@playwright/test'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Singapore', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()).replaceAll('-', '')
export default defineConfig({
  testDir: './e2e', fullyParallel: false, workers: 1, retries: 0,
  timeout: 30_000, expect: { timeout: 7000 },
  outputDir: `./evidence/${date}/R01/artifacts`,
  reporter: [['list'], ['json', { outputFile: fileURLToPath(new URL(`./evidence/${date}/R01/browser-report.json`, import.meta.url)) }]],
  use: {
    baseURL: 'http://127.0.0.1:5174', browserName: 'chromium',
    channel: process.env.OHW_BROWSER_CHANNEL || undefined,
    colorScheme: 'light', trace: 'retain-on-failure',
  },
  webServer: [
    { command: 'npm start', url: 'http://127.0.0.1:4311/health', cwd: root,
      env: { OHW_PORT: '4311', OHW_WORKBENCH_PREVIEW: '0' }, reuseExistingServer: false, timeout: 30_000 },
    { command: 'npm run dev', url: 'http://127.0.0.1:5174', cwd: root,
      env: { OHW_PORT: '4312', OHW_WEB_PORT: '5174', OHW_WORKBENCH_PREVIEW: '1' }, reuseExistingServer: false, timeout: 30_000 },
  ],
})
