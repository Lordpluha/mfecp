import { defineConfig } from '@playwright/test'
import { CSR_HOSTS, dev, REMOTES, SSR_HOSTS } from './servers.ts'

const servers = (kind: string, ports: Record<string, number>, path: string) =>
  Object.entries(ports).map(([name, port]) => ({
    command: `pnpm --filter @poc/${kind}-${name} run ${dev ? 'dev' : 'start'}`,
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
  // All hosts at once are too much for a small machine, hence two suites.
  webServer: [
    ...servers('remote', REMOTES, '/mfecp/manifest.json'),
    ...servers('host', process.env.SUITE === 'csr' ? CSR_HOSTS : SSR_HOSTS, '/'),
  ],
})
