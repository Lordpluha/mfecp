import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { expect, type Page, test } from '@playwright/test'
import { dev, RENDERING_REMOTES, SSR_HOSTS as HOSTS } from './servers.ts'


const button = (page: Page, name: string) => page.getByRole('button', { name })

function watch(page: Page) {
  const problems: string[] = []
  page.on('pageerror', (error) => problems.push(error.message))
  page.on('console', (message) => {
    // Includes warnings, because Vue and Svelte report hydration mismatches that way.
    if (/hydrat|mismatch/i.test(message.text()) && message.type() !== 'info' && message.type() !== 'log')
      problems.push(message.text())
    else if (message.type() === 'error') problems.push(message.text())
  })
  return problems
}

for (const [host, port] of Object.entries(HOSTS))
  for (const [remote, remotePort] of Object.entries(RENDERING_REMOTES)) {
    const url = `http://localhost:${port}/?remote=${remote}`

    test(`${host} renders ${remote} without JavaScript`, async ({ browser }) => {
      const page = await browser.newPage({ javaScriptEnabled: false })
      await page.goto(url)
      await expect(page.getByTestId('product')).toHaveText('Rate Turntable')
      await expect(page.getByTestId('note')).toHaveText('Sale')
      await expect(page.getByTestId('card')).toBeVisible()
      await expect(page.getByText('Loading reviews…')).toHaveCount(0)
      const flag = page.getByRole('img', { name: 'EU' })
      await expect(flag).toHaveAttribute('src', `http://localhost:${remotePort}/flags/eu.svg`)
      // In development, Vite delivers component CSS through JavaScript.
      if (!dev) await expect(page.getByTestId('card')).toHaveCSS('display', 'grid')
      await page.close()
    })

    test(`${host} hydrates ${remote}`, async ({ page }) => {
      const problems = watch(page)
      // Marks the server's element, to see whether the same one survives.
      await page.addInitScript(() => {
        new MutationObserver((_records, observer) => {
          const card = document.querySelector('[data-testid=card]')
          if (!card) return
          ;(card as unknown as { fromServer: boolean }).fromServer = true
          observer.disconnect()
        }).observe(document, { childList: true, subtree: true })
      })
      await page.goto(url)
      // A click before hydration is lost, so repeat it until the event arrives.
      await expect(async () => {
        await button(page, '4 stars').click()
        await expect(page.getByTestId('last')).toHaveText('Last rating: 4', { timeout: 300 })
      }).toPass()
      await expect(page.getByTestId('card')).toHaveCount(1)
      await button(page, 'Next product').click()
      await expect(page.getByTestId('product')).toHaveText('Rate Amplifier')
      await expect(button(page, '4 stars')).toHaveAttribute('aria-pressed', 'true')
      // An Angular host sets `innerHTML` again. Angular remotes before 0.7 replaced their HTML.
      const replaces = remote === 'angular' && process.env.PREVIOUS_SIDE === 'remote'
      // In development, React's Strict Mode mounts everything twice.
      const strict = dev && (host === 'next' || host === 'tanstack')
      if (!replaces && host !== 'angular-ssr' && !strict)
        expect(
          await page.getByTestId('card').evaluate((card) => (card as unknown as { fromServer?: boolean }).fromServer),
        ).toBe(true)
      expect(problems).toEqual([])
    })
  }

for (const [host, port] of Object.entries(HOSTS))
  test(`${host} stays up when the remote is down`, async ({ page }) => {
    const response = await page.goto(`http://localhost:${port}/?remote=offline`)
    expect(response?.status()).toBe(200)
    expect(await response?.text()).toContain('Loading reviews…')
    await expect(page.getByRole('alert').filter({ hasText: 'MANIFEST_UNAVAILABLE' })).toBeVisible()
  })

for (const [host, port] of Object.entries(HOSTS))
  test(`${host} renders a remote without a render endpoint in the browser`, async ({ page }) => {
    test.skip(Boolean(process.env.PREVIOUS), 'releases before 0.5 do not have this remote')
    const response = await page.goto(`http://localhost:${port}/?remote=client-only`)
    expect(await response?.text()).toContain('Loading reviews…')
    await expect(page.getByTestId('remote')).toContainText('Remote React')
  })

test('a remote uses its own backend from the host page', async ({ page }) => {
  await page.goto(`http://localhost:${HOSTS.next}/?remote=tanstack`)
  await expect(page.getByTestId('count')).toHaveText('7 reviews')
  await button(page, 'Next product').click()
  await expect(page.getByTestId('count')).toHaveText('3 reviews')
})

test('client navigation unmounts the remote and mounts it again', async ({ page }) => {
  const problems = watch(page)
  await page.goto(`http://localhost:${HOSTS.next}/?remote=tanstack`)
  await expect(page.getByTestId('count')).toHaveText('7 reviews')
  await page.getByRole('link', { name: 'About' }).click()
  await expect(page.getByRole('heading', { name: 'About' })).toBeVisible()
  await expect(page.locator('[data-testid=card]:visible')).toHaveCount(0)
  await page.goBack()
  await expect(page.locator('[data-testid=count]:visible')).toHaveText('7 reviews')
  expect(problems).toEqual([])
})

test('an edit in the TanStack Start remote reaches Next.js and keeps state', async ({ page }) => {
  test.skip(!dev, 'development only')
  const file = fileURLToPath(new URL('../remotes/tanstack/src/mfecp/ReviewCard.tsx', import.meta.url))
  const source = await readFile(file, 'utf8')
  await page.goto(`http://localhost:${HOSTS.next}/?remote=tanstack`)
  await expect(page.getByTestId('count')).toHaveText('7 reviews')
  await button(page, '4 stars').click()
  try {
    await writeFile(file, source.replace('Show details', 'More'))
    await expect(button(page, 'More')).toBeVisible()
    await expect(button(page, '4 stars')).toHaveAttribute('aria-pressed', 'true')
  } finally {
    await writeFile(file, source)
  }
})
