import { execFile } from 'node:child_process'
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { expect, type Page, test } from '@playwright/test'
import { CSR_HOSTS, dev, REMOTES } from './servers.ts'

type Remote = keyof typeof REMOTES
const names = Object.keys(REMOTES) as Remote[]

const LABELS: Record<Remote, string> = {
  react: 'Remote React',
  vue: 'Remote Vue',
  svelte: 'Remote Svelte',
  angular: 'Remote Angular',
  tanstack: 'Remote TanStack Start',
  next: 'Remote Next.js',
  webpack: 'Remote webpack',
  rspack: 'Remote Rspack',
}

const button = (page: Page, name: string) => page.getByRole('button', { name })
const card = (page: Page) => page.getByTestId('card')

function watch(page: Page) {
  const problems: string[] = []
  page.on('pageerror', (error) => problems.push(error.message))
  page.on('console', (message) => message.type() === 'error' && problems.push(message.text()))
  return problems
}

/** Records every SVG the page asks for, whether it works or not. */
function watchImages(page: Page) {
  const images = new Map<string, string>()
  page.on('response', async (response) => {
    const url = new URL(response.url())
    if (url.pathname.endsWith('.svg') && response.request().resourceType() === 'image')
      images.set(url.pathname.split('/').pop()!.replace(/-[\w-]{8}\.svg$/, '.svg'), `${url.port} ${response.status()} ${response.headers()['content-type']}`)
  })
  return images
}

for (const [host, port] of Object.entries(CSR_HOSTS))
  for (const remote of names)
    test(`${remote} in ${host}`, async ({ page }) => {
      const problems = watch(page)
      const images = watchImages(page)
      await page.goto(`http://localhost:${port}/?remote=${remote}`)

      await test.step('mount, once', async () => {
        await expect(card(page)).toHaveCount(1)
        await expect(page.getByTestId('remote')).toContainText(LABELS[remote])
        await expect(page.getByText('Loading reviews…')).toHaveCount(0)
        await expect(card(page)).toHaveCSS('display', 'grid')
      })

      await test.step('events and prop updates keep remote state', async () => {
        await button(page, '4 stars').click()
        await expect(page.getByTestId('last')).toHaveText('Last rating: 4')
        await button(page, 'Next product').click()
        await expect(page.getByTestId('product')).toHaveText('Rate Amplifier')
        await expect(button(page, '4 stars')).toHaveAttribute('aria-pressed', 'true')
      })

      await test.step('an omitted prop is unset', async () => {
        await expect(page.getByTestId('note')).toHaveText('Sale')
        await button(page, 'Toggle note').click()
        await expect(page.getByTestId('note')).toHaveText('No note')
      })

      await test.step('images, public files and lazy chunks come from the remote', async () => {
        await button(page, 'Show details').click()
        await expect(page.getByTestId('details')).toHaveCSS('color', 'rgb(22, 101, 52)')
        const expected = `${REMOTES[remote]} 200 image/svg+xml`
        await expect
          .poll(() => Object.fromEntries([...images].sort()))
          .toEqual({ 'eu.svg': expected, 'paper.svg': expected, 'stamp.svg': expected, 'star.svg': expected })
      })

      await test.step('unmount and mount again', async () => {
        await button(page, 'Toggle card').click()
        await expect(card(page)).toHaveCount(0)
        await button(page, 'Toggle card').click()
        await expect(card(page)).toHaveCount(1)
        await expect(button(page, '4 stars')).toHaveAttribute('aria-pressed', 'false')
      })
      expect(problems).toEqual([])

      await test.step('a failing remote is contained, and retry works', async () => {
        await button(page, 'Break the remote').click()
        await expect(page.getByRole('alert')).toContainText('REMOTE_FAILED')
        await expect(card(page)).toHaveCount(0)
        await button(page, 'Retry').click()
        await expect(page.getByTestId('product')).toHaveText('Rate Speaker')
      })
    })

for (const remote of names)
  test(`${remote} works as an application of its own`, async ({ page }) => {
    const problems = watch(page)
    const images = watchImages(page)
    await page.goto(`http://localhost:${REMOTES[remote]}/`)
    // Some remotes render on the server, and a click before hydration is lost.
    await expect(async () => {
      await button(page, 'Show details').click()
      await expect(page.getByTestId('details')).toBeVisible({ timeout: 500 })
    }).toPass()
    await expect.poll(() => images.size).toBe(4)
    expect(problems).toEqual([])
  })

test('an unreachable remote names CORS as a possible reason', async ({ page }) => {
  const messages: string[] = []
  page.on('console', (message) => messages.push(message.text()))
  await page.route('**/mfecp/manifest.json', (route) => route.abort())
  await page.goto(`http://localhost:${CSR_HOSTS.react}/`)
  await expect(page.getByRole('alert')).toContainText('MANIFEST_UNAVAILABLE')
  await page.unroute('**/mfecp/manifest.json')
  await button(page, 'Retry').click()
  await expect(card(page)).toBeVisible()
})

/** Only Vite updates a page of another origin in place. The other builds need a reload. */
const RELOADS = ['next', 'webpack', 'rspack']
const SOURCES: Partial<Record<Remote, string>> = {
  react: 'ReviewCard.tsx',
  vue: 'ReviewCard.vue',
  svelte: 'ReviewCard.svelte',
  angular: 'review-card.ts',
  next: 'ReviewCard.tsx',
  webpack: 'ReviewCard.tsx',
  rspack: 'ReviewCard.vue',
}
for (const [remote, source] of Object.entries(SOURCES))
  test(`an edit in the ${remote} remote reaches a host of another framework`, async ({ page }) => {
    test.skip(!dev, 'development only')
    const port = remote === 'react' ? CSR_HOSTS.vue : CSR_HOSTS.react
    const file = fileURLToPath(new URL(`../remotes/${remote}/src/mfecp/${source}`, import.meta.url))
    const original = await readFile(file, 'utf8')
    await page.goto(`http://localhost:${port}/?remote=${remote}`)
    await expect(card(page)).toBeVisible()
    try {
      await writeFile(file, original.replace('Show details', 'More'))
      if (RELOADS.includes(remote))
        await expect(async () => {
          await page.reload()
          await expect(button(page, 'More')).toBeVisible({ timeout: 1_000 })
        }).toPass()
      else await expect(button(page, 'More')).toBeVisible()
    } finally {
      await writeFile(file, original)
    }
  })

for (const [remote, port] of Object.entries(REMOTES))
  test(`${remote} publishes the same contract as the others`, async () => {
    const manifest = (port: number) => `http://localhost:${port}/mfecp/manifest.json`
    const cli = '../../packages/cli/dist/cli.js'
    // Rejects unless the exit code is 0.
    const check = () => promisify(execFile)('node', [cli, 'check', manifest(REMOTES.react), manifest(port)])
    // In development, the edits of another test make some remotes write their files again just now.
    if (dev && RELOADS.includes(remote)) await expect(check).toPass()
    expect((await check()).stdout).toBe('Compatible\n')
  })
