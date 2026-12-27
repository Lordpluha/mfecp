import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { expect, type Page, test } from '@playwright/test'

const dev = process.env.POC_MODE === 'dev'
const button = (page: Page, name: string) => page.getByRole('button', { name })

test('mounts, updates, emits events and unmounts under Strict Mode', async ({ page }) => {
  const problems: string[] = []
  page.on('pageerror', (error) => problems.push(error.message))
  page.on('console', (message) => message.type() === 'error' && problems.push(message.text()))
  await page.goto('/')
  await expect(page.getByTestId('card')).toHaveCount(1)
  await expect(page.getByTestId('host-react')).toHaveText('Host React 19.3.1')
  await expect(page.getByTestId('remote-react')).toHaveText('Remote React 19.2.9')
  await expect(page.getByTestId('card')).toHaveCSS('display', 'grid')

  await button(page, '4 stars').click()
  await expect(page.getByTestId('last')).toHaveText('Last rating: 4')
  await button(page, 'Next product').click()
  await expect(page.getByTestId('product')).toHaveText('Rate Amplifier')
  await expect(button(page, '4 stars')).toHaveAttribute('aria-pressed', 'true')

  await button(page, 'Toggle card').click()
  await expect(page.getByTestId('card')).toHaveCount(0)
  await button(page, 'Toggle card').click()
  await expect(page.getByTestId('card')).toHaveCount(1)
  expect(problems).toEqual([])
})

test('loads images, lazy chunks and their CSS from the remote origin', async ({ page }) => {
  await page.goto('/')
  const image = page.getByTestId('card').locator('img').first()
  await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.naturalWidth)).toBeGreaterThan(0)
  await button(page, 'Show details').click()
  await expect(page.getByTestId('details')).toHaveCSS('color', 'rgb(22, 101, 52)')
})

test('shows the fallback while the remote is down, and recovers on retry', async ({ page }) => {
  await page.route('**/mfecp/manifest.json', (route) => route.abort())
  await page.goto('/')
  await expect(page.getByRole('alert')).toContainText('MANIFEST_UNAVAILABLE')
  await page.unroute('**/mfecp/manifest.json')
  await button(page, 'Retry').click()
  await expect(page.getByTestId('card')).toBeVisible()
})

test('the remote still works as an application', async ({ page }) => {
  await page.goto('http://localhost:4201/')
  await button(page, 'Show details').click()
  await expect(page.getByTestId('details')).toHaveCSS('color', 'rgb(22, 101, 52)')
})

test('an edit in the remote reaches the host and keeps state', async ({ page }) => {
  test.skip(!dev, 'development only')
  const file = fileURLToPath(new URL('../remote-vite/src/mfecp/ReviewCard.tsx', import.meta.url))
  const source = await readFile(file, 'utf8')
  await page.goto('/')
  await button(page, '3 stars').click()
  try {
    await writeFile(file, source.replace('Show details', 'More'))
    await expect(button(page, 'More')).toBeVisible()
    await expect(button(page, '3 stars')).toHaveAttribute('aria-pressed', 'true')
  } finally {
    await writeFile(file, source)
  }
})
