// Mounts and unmounts many times. What the page still holds afterwards must not grow with the count.
import { expect, test } from '@playwright/test'
import { CSR_HOSTS, dev, REMOTES } from './servers.ts'

const pairs = [
  ...Object.keys(REMOTES).map((remote) => ({ host: 'react' as const, remote })),
  ...(['vue', 'svelte', 'angular'] as const).map((host) => ({ host, remote: 'react' })),
]
const ROUNDS = 40

for (const { host, remote } of pairs)
  test(`${remote} in ${host} leaves nothing behind`, async ({ page, browserName }) => {
    test.skip(dev || browserName !== 'chromium', 'needs a production build and the Chrome DevTools protocol')
    test.setTimeout(60_000)
    await page.goto(`http://localhost:${CSR_HOSTS[host]}/?remote=${remote}`)
    await expect(page.getByTestId('card')).toBeVisible()
    const client = await page.context().newCDPSession(page)
    await client.send('Performance.enable')

    const cycle = (times: number) =>
      page.evaluate(async (times) => {
        const toggle = [...document.querySelectorAll('button')].find((item) => item.textContent === 'Toggle card')!
        const until = async (present: boolean) => {
          while (Boolean(document.querySelector('[data-testid=card]')) !== present) await new Promise((resolve) => setTimeout(resolve, 5))
        }
        for (let i = 0; i < times; i++) {
          toggle.click()
          await until(false)
          toggle.click()
          await until(true)
        }
      }, times)
    const measure = async () => {
      await page.waitForTimeout(200)
      for (let i = 0; i < 3; i++) await client.send('HeapProfiler.collectGarbage')
      const { metrics } = await client.send('Performance.getMetrics')
      const get = (name: string) => metrics.find((metric) => metric.name === name)!.value
      return { nodes: get('Nodes'), listeners: get('JSEventListeners'), heap: get('JSHeapUsedSize') }
    }

    await cycle(10)
    const before = await measure()
    await cycle(ROUNDS)
    const after = await measure()
    const perRound = {
      nodes: (after.nodes - before.nodes) / ROUNDS,
      listeners: (after.listeners - before.listeners) / ROUNDS,
      heapKb: (after.heap - before.heap) / ROUNDS / 1024,
    }
    test.info().annotations.push({ type: 'per round', description: JSON.stringify(perRound) })
    if (process.env.REPORT) console.log(host, remote, JSON.stringify(perRound))
    // One mount has dozens of nodes and listeners.
    expect(perRound.nodes).toBeLessThan(1)
    expect(perRound.listeners).toBeLessThan(1)
  })
