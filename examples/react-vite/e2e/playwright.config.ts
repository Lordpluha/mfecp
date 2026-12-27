import { defineConfig } from '@playwright/test'

const script = process.env.POC_MODE === 'dev' ? 'dev' : 'start'

export default defineConfig({
  testDir: '.',
  workers: 1,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  use: { baseURL: 'http://localhost:4200', trace: 'retain-on-failure' },
  webServer: [
    { command: `pnpm --filter @poc/remote-vite run ${script}`, url: 'http://localhost:4201/mfecp/manifest.json' },
    { command: `pnpm --filter @poc/host-vite run ${script}`, url: 'http://localhost:4200' },
  ],
})
