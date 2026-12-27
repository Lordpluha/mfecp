import { defineConfig } from '@playwright/test'
import { resolve } from 'node:path'
import { CSR_HOSTS, dev, REMOTES, SSR_HOSTS } from './servers.ts'

/**
 * `scripts/test-skew.mjs` sets this to a checkout of the last release and names the side to take from there.
 * Host and remote are then from different releases, as in production between two deployments.
 */
const { PREVIOUS, PREVIOUS_SIDE } = process.env

const servers = (kind: string, ports: Record<string, number>, path: string) =>
  Object.entries(ports).map(([name, port]) => ({
    command: `pnpm --filter @poc/${kind}-${name} run ${dev ? 'dev' : 'start'}`,
    url: `http://localhost:${port}${path}`,
    cwd: PREVIOUS && kind === PREVIOUS_SIDE ? resolve(PREVIOUS) : undefined,
  }))

export default defineConfig({
  testDir: '.',
  globalSetup: './warm-up.ts',
  fullyParallel: true,
  workers: 4,
  timeout: 20_000,
  expect: { timeout: 8_000 },
  use: { trace: 'retain-on-failure' },
  // Development servers are the same for every browser, so one is enough there.
  projects: (dev || PREVIOUS ? ['chromium'] : ['chromium', 'firefox', 'webkit']).map((browserName) => ({
    name: browserName,
    use: { browserName: browserName as 'chromium' },
  })),
  // All hosts at once are too much for a small machine, hence two suites.
  webServer: [
    ...servers('remote', REMOTES, '/mfecp/manifest.json'),
    // Not a review card, and releases before 0.4 do not have it.
    ...(process.env.SUITE === 'csr' && !PREVIOUS ? servers('remote', { support: 4261 }, '/mfecp/manifest.json') : []),
    ...servers('host', process.env.SUITE === 'csr' ? CSR_HOSTS : SSR_HOSTS, '/'),
  ],
})
