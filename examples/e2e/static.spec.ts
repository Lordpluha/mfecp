import { expect, type Page, test } from '@playwright/test'
import { dev, REMOTES, RENDERING_REMOTES, SSR_HOSTS } from './servers.ts'

test.skip(dev, 'static pages exist only in a build')

const { next, nuxt } = SSR_HOSTS
const button = (page: Page, name: string) => page.getByRole('button', { name })

function watch(page: Page) {
  const problems: string[] = []
  page.on('pageerror', (error) => problems.push(error.message))
  page.on('console', (message) => message.type() === 'error' && problems.push(message.text()))
  return problems
}

async function expectInteractive(page: Page) {
  await expect(async () => {
    await button(page, '4 stars').click()
    await expect(page.getByTestId('last')).toHaveText('Last rating: 4', { timeout: 300 })
  }).toPass()
  await button(page, 'Next product').click()
  await expect(page.getByTestId('product')).toHaveText('Rate Amplifier')
}

const PAGES = [
  ...Object.entries(SSR_HOSTS).map(([host, port]) => ({ mode: 'ssg', host, port })),
  ...Object.entries({ next, nuxt }).map(([host, port]) => ({ mode: 'isr', host, port })),
]
for (const { mode, host, port } of PAGES)
  for (const remote of Object.keys(REMOTES))
    test(`${mode}: ${remote} in ${host}`, async ({ page, request }) => {
      const url = `http://localhost:${port}/${mode}/${remote}`
      const html = await (await request.get(url)).text()
      if (Object.hasOwn(RENDERING_REMOTES, remote)) expect(html).toContain('Show details')
      else expect(html).toContain('Loading reviews…')
      // The same HTML again: every server render would have a new id.
      if (mode === 'ssg') expect(await (await request.get(url)).text()).toBe(html)

      const problems = watch(page)
      await page.goto(url)
      await expectInteractive(page)
      expect(problems).toEqual([])
    })

for (const [host, port] of Object.entries({ next, nuxt }))
  test(`isr: ${host} renders the remote again after a while`, async ({ request }) => {
    const id = async () =>
      /data-mfecp-root=\W+(mfecp-\w+)/.exec(await (await request.get(`http://localhost:${port}/isr/react`)).text())?.[1]
    const first = await id()
    expect(first).toBeTruthy()
    await expect.poll(id, { intervals: [500], timeout: 10_000 }).not.toBe(first)
  })

test('a static page replaces HTML of an older version of the remote', async ({ page }) => {
  const problems = watch(page)
  // The remote was deployed again after this page was built: same component, other file.
  await page.route('**/mfecp/manifest.json', async (route) => {
    const manifest = await (await route.fetch()).json()
    manifest.components.ReviewCard.entry += '?deployed-again'
    await route.fulfill({ json: manifest, headers: { 'access-control-allow-origin': '*' } })
  })
  await page.goto(`http://localhost:${next}/ssg/react`)
  await page.getByTestId('card').evaluate((card) => card.setAttribute('data-from-build', ''))
  await expectInteractive(page)
  await expect(page.getByTestId('card')).toHaveCount(1)
  await expect(page.getByTestId('card')).not.toHaveAttribute('data-from-build')
  expect(problems).toEqual([])
})
