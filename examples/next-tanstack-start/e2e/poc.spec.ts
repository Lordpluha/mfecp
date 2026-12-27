import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { expect, type Page, test } from '@playwright/test'

const dev = process.env.POC_MODE === 'dev'
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name })

let problems: string[]

test.beforeEach(async ({ page }) => {
  problems = []
  page.on('pageerror', (error) => problems.push(error.message))
  page.on('console', (message) => {
    // The offline remote is unreachable on purpose, and the browser logs that by itself.
    if (message.type() === 'error' && !message.location().url.includes(':4199')) problems.push(message.text())
  })
  await page.goto('/')
  await expect(page.getByTestId('card')).toBeVisible()
  // Loaded by an effect, so the server's HTML has been hydrated.
  await expect(page.getByTestId('stock')).toContainText('in stock')
})

test('renders a TanStack Start component on its own React, with CSS and its own backend', async ({ page }) => {
  await expect(page.getByTestId('remote-react')).toHaveText('Remote React 19.2.9')
  await expect(page.getByTestId('host-react')).not.toContainText('19.2.9')
  await expect(page.getByTestId('stock')).toHaveText('7 in stock')
  await expect(page.getByTestId('card')).toHaveCSS('display', 'grid')
  await expect(page.getByText('Loading the card…')).toHaveCount(0)
  expect(problems).toEqual([])
})

test('updates props without losing remote state, and delivers typed events', async ({ page }) => {
  await button(page, 'Quantity: 1').click()
  await button(page, 'Raise price').click()
  await button(page, 'Toggle highlight').click()
  await expect(page.getByTestId('price')).toHaveText('259 EUR')
  await expect(page.getByTestId('card')).toHaveCSS('border-color', 'rgb(249, 115, 22)')
  await expect(button(page, 'Quantity: 2')).toBeVisible()
  await button(page, 'Add to cart').click()
  await expect(page.getByTestId('cart')).toHaveText('Cart: 2 × A1')
  await button(page, 'Add to cart').click()
  await expect(page.getByTestId('cart')).toHaveText('Cart: 2 × A1, 2 × A1')
  expect(problems).toEqual([])
})

test('unmounts on toggle and on client navigation, and mounts again', async ({ page }) => {
  for (let i = 0; i < 5; i++) {
    await button(page, 'Toggle card').click()
    await expect(page.getByTestId('card')).toHaveCount(0)
    await button(page, 'Toggle card').click()
    await expect(page.getByTestId('card')).toHaveCount(1)
  }
  await page.getByRole('link', { name: 'About' }).click()
  await expect(page.getByRole('heading', { name: 'About' })).toBeVisible()
  await expect(page.locator('[data-testid=card]:visible')).toHaveCount(0)
  await page.getByRole('link', { name: 'Shop' }).click()
  await expect(page.getByTestId('card')).toBeVisible()
  expect(problems).toEqual([])
})

test('contains a render error and an unreachable remote', async ({ page }) => {
  await expect(page.getByTestId('offline').getByRole('alert')).toHaveText('MANIFEST_UNAVAILABLE')
  await button(page, 'Break the remote').click()
  await expect(page.getByTestId('remote').getByRole('alert')).toContainText('REMOTE_FAILED')
  await button(page, 'Toggle highlight').click()
  await button(page, 'Retry').click()
  await expect(page.getByTestId('price')).toHaveText('249 EUR')
})

test('the server renders the remote, with images from its origin', async ({ request, page }) => {
  const html = await (await request.get('/')).text()
  expect(html).toContain('Verified')
  expect(html).toContain('Remote React')
  expect(html).not.toContain('Loading the card…')
  const badge = page.getByRole('img', { name: 'Verified' })
  await expect(badge).toHaveAttribute('src', 'http://localhost:4101/badge.svg')
  expect(await badge.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth)).toBeGreaterThan(0)
})

test('an edit in the remote reaches the Next.js page and keeps state', async ({ page }) => {
  test.skip(!dev, 'development only')
  const file = fileURLToPath(new URL('../remote-tanstack/src/mfecp/ProductCard.tsx', import.meta.url))
  const source = await readFile(file, 'utf8')
  await button(page, 'Quantity: 1').click()
  try {
    await writeFile(file, source.replace('Add to cart', 'Buy now'))
    await expect(button(page, 'Buy now')).toBeVisible()
    await expect(button(page, 'Quantity: 2')).toBeVisible()
  } finally {
    await writeFile(file, source)
  }
})
