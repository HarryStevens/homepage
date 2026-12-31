import { defineConfig } from '@playwright/test'
import { existsSync } from 'node:fs'
const executablePath =
  process.env.CHROME_PATH || ['/usr/bin/chromium', '/usr/bin/google-chrome'].find(existsSync)
export default defineConfig({
  testMatch: '**/office.spec.js',
  timeout: 90000,
  workers: 1,
  expect: { timeout: 20000 },
  webServer: {
    command: 'python3 -m http.server 3131 --bind 127.0.0.1 --directory dist',
    url: 'http://127.0.0.1:3131',
    stderr: 'ignore',
  },
  use: {
    baseURL: 'http://127.0.0.1:3131',
    launchOptions: { executablePath, args: ['--enable-unsafe-swiftshader'] },
  },
})
