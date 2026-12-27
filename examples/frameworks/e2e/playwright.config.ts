import { defineConfig } from '@playwright/test'

const script = process.env.POC_MODE === 'dev' ? 'dev' : 'start'
const PORTS = { react: 4200, vue: 4210, svelte: 4220, angular: 4230 }

export default defineConfig({
  testDir: '.',
  fullyParallel: true,
  workers: 4,
  timeout: 20_000,
  expect: { timeout: 6_000 },
  use: { trace: 'retain-on-failure' },
  webServer: Object.entries(PORTS).flatMap(([framework, port]) => [
    {
      command: `pnpm --filter @poc/remote-${framework} run ${script}`,
      url: `http://localhost:${port + 1}/mfecp/manifest.json`,
    },
    { command: `pnpm --filter @poc/host-${framework} run ${script}`, url: `http://localhost:${port}` },
  ]),
})
