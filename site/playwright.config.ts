import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'test',
  fullyParallel: true,
  workers: 4,
  use: { baseURL: 'http://localhost:4290/mfecp/' },
  webServer: { command: 'pnpm start', url: 'http://localhost:4290/mfecp/' },
})
