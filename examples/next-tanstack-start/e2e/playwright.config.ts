import { defineConfig } from '@playwright/test'

const script = process.env.POC_MODE === 'dev' ? 'dev' : 'start'

export default defineConfig({
  testDir: '.',
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  use: { baseURL: 'http://localhost:4100', trace: 'retain-on-failure' },
  webServer: [
    { command: `pnpm --filter @poc/remote-tanstack run ${script}`, url: 'http://localhost:4101/mfecp/manifest.json' },
    { command: `pnpm --filter @poc/host-next run ${script}`, url: 'http://localhost:4100' },
  ],
})
