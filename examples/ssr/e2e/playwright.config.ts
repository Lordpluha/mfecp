import { defineConfig } from '@playwright/test'

const script = process.env.POC_MODE === 'dev' ? 'dev' : 'start'
export const REMOTES = { react: 4201, vue: 4211, svelte: 4221, angular: 4231, tanstack: 4241 }
const HOSTS = { next: 4300, tanstack: 4310, sveltekit: 4320, nuxt: 4330, angular: 4340 }

const servers = (prefix: string, ports: Record<string, number>, path: string) =>
  Object.entries(ports).map(([name, port]) => ({
    command: `pnpm --filter @poc/${prefix}-${name} run ${script}`,
    url: `http://localhost:${port}${path}`,
  }))

export default defineConfig({
  testDir: '.',
  globalSetup: './warm-up.ts',
  fullyParallel: true,
  workers: 4,
  timeout: 20_000,
  expect: { timeout: 8_000 },
  use: { trace: 'retain-on-failure' },
  webServer: [...servers('remote', REMOTES, '/mfecp/manifest.json'), ...servers('ssr', HOSTS, '/')],
})
