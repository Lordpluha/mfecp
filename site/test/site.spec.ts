import { expect, type Page, test } from '@playwright/test'

const HOSTS = ['react', 'vue', 'svelte', 'angular']
const REMOTES = { react: 'React', vue: 'Vue', svelte: 'Svelte', angular: 'Angular', next: 'Next.js', tanstack: 'TanStack Start', webpack: 'webpack', rspack: 'Rspack' }

/** The only server call: this card asks the API of its remote, which a static site does not have. */
const API = /\/api\/reviews\//

/** A file that was not found, or an error, would go unnoticed on a page that still looks right. */
function watch(page: Page) {
  const problems: string[] = []
  page.on('response', (response) => response.status() >= 400 && !API.test(response.url()) && problems.push(`${response.status()} ${response.url()}`))
  page.on('console', (message) => message.type() === 'error' && !API.test(message.location().url) && problems.push(message.text()))
  page.on('pageerror', (error) => problems.push(error.message))
  return problems
}

test('the first screen shows what the check says about a change', async ({ page }) => {
  await page.goto('./')
  const verdict = page.locator('#verdict')
  await expect(verdict).toContainText('No.')
  await expect(verdict).toContainText('ReviewCard: props.product was removed')
  await expect(verdict).toContainText('2 incompatible change(s)')
  await page.getByRole('radio', { name: 'Add an optional prop' }).check()
  await expect(verdict).toContainText('Yes.')
  await expect(verdict).toContainText('Compatible')
  await expect(page.locator('#contract')).toContainText('+   badge?: string')
})

test('the page hosts every remote, passes props and receives events', async ({ page }) => {
  const problems = watch(page)
  await page.goto('./')
  for (const [index, framework] of Object.values(REMOTES).entries()) {
    const name = ['React', 'Vue', 'Svelte', 'Angular', 'Next.js', 'TanStack Start', 'React, webpack', 'Vue, Rspack'][index]!
    await page.getByRole('radio', { name, exact: true }).check()
    await expect(page.locator('#card').getByTestId('remote')).toContainText(`Remote ${framework}`)
    await page.getByLabel('product').fill(`Amplifier ${index}`)
    await expect(page.locator('#card').getByTestId('product')).toContainText(`Amplifier ${index}`)
    await page.locator('#card').getByRole('button', { name: `${(index % 5) + 1} stars` }).click()
    await expect(page.locator('#received')).toHaveText(JSON.stringify({ stars: (index % 5) + 1 }))
  }
  await page.waitForLoadState('networkidle')
  expect(problems).toEqual([])
})

test('the pointer loads a card before the click', async ({ page }) => {
  await page.goto('./')
  await expect(page.locator('#card').getByTestId('card')).toBeVisible()
  const entry = page.waitForResponse(/remotes\/svelte\/assets\/ReviewCard-.*\.js/)
  await page.getByRole('radio', { name: 'Svelte' }).hover()
  await entry
  await page.waitForLoadState('networkidle')
  const requests: string[] = []
  page.on('request', (request) => requests.push(request.url()))
  await page.getByRole('radio', { name: 'Svelte' }).check()
  await expect(page.locator('#card').getByTestId('remote')).toHaveText('Remote Svelte')
  expect(requests.filter((url) => /\.(js|json|css)$/.test(url))).toEqual([])
})

test('a crash leaves the page working, and the card can be loaded again', async ({ page }) => {
  await page.goto('./')
  await expect(page.locator('#card').getByTestId('card')).toBeVisible()
  await page.getByRole('button', { name: 'Make the card crash' }).click()
  await expect(page.getByRole('alert')).toContainText('REMOTE_FAILED')
  await page.getByRole('button', { name: 'Load it again' }).click()
  await expect(page.locator('#card').getByTestId('product')).toContainText('Turntable')
})

test('the frame shows the chosen pair', async ({ page }) => {
  await page.goto('./')
  const frame = page.frameLocator('#pair-frame')
  await page.getByLabel('Host').selectOption('svelte')
  await page.getByLabel('Remote').selectOption('angular')
  await expect(frame.getByRole('heading')).toHaveText('Shop, running on Svelte')
  await expect(frame.getByTestId('remote')).toContainText('Remote Angular')
  await page.getByLabel('Remote').selectOption('offline')
  await expect(frame.getByRole('alert')).toContainText('MANIFEST_UNAVAILABLE')
})

for (const host of HOSTS)
  test(`${host} shows every remote without a missing file`, async ({ page }) => {
    const problems = watch(page)
    for (const [remote, framework] of Object.entries(REMOTES)) {
      await page.goto(`hosts/${host}/?remote=${remote}`)
      await expect(page.getByTestId('remote')).toContainText(`Remote ${framework}`)
      await page.getByRole('button', { name: 'Show details' }).click()
      await expect(page.getByTestId('details')).toBeVisible()
      await page.waitForLoadState('networkidle')
    }
    expect(problems).toEqual([])
  })
