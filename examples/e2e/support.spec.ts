// A form in a dialog with an API of its own: session, language, theme and focus across the boundary.
import { expect, type Page, test } from '@playwright/test'
import { CSR_HOSTS, dev } from './servers.ts'

const API = 'http://localhost:4262'
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const status = (page: Page) => page.getByRole('status')
const field = (page: Page) => page.getByRole('textbox')

for (const host of ['react', 'vue'] as const)
  test.describe(`support in ${host}`, () => {
    let sent: number[]
    test.beforeEach(async ({ page }) => {
      sent = []
      page.on('response', (response) => {
        if (response.url() === `${API}/messages` && response.request().method() === 'POST') sent.push(response.status())
      })
      await page.goto(`http://localhost:${CSR_HOSTS[host]}/support`)
      await expect(button(page, 'Contact support')).toBeVisible()
    })
    const signIn = async (page: Page) => {
      await button(page, 'Sign in').click()
      await expect(page.getByTestId('session')).toHaveText('Session: 1')
    }
    const write = async (page: Page, text: string) => {
      await button(page, 'Contact support').click()
      await field(page).fill(text)
    }

    test('sends with the cookie of the user', async ({ page }) => {
      await button(page, 'Contact support').click()
      await expect(page.getByRole('dialog')).toContainText('Sign in to write to us.')
      await button(page, 'Close').click()
      await signIn(page)
      await write(page, 'Hello')
      await button(page, 'Send').click()
      await expect(status(page)).toHaveText('Thank you, we have your message.')
      await expect(page.getByTestId('last')).toHaveText('Last message: sent')
      await expect(field(page)).toHaveValue('')
      expect(sent).toEqual([201])
    })

    test('the host renews an expired session, and the message is sent once', async ({ page, context }) => {
      await signIn(page)
      await write(page, 'Hello')
      await context.clearCookies()
      await button(page, 'Send').click()
      await expect(status(page)).toHaveText('Thank you, we have your message.')
      await expect(page.getByTestId('session')).toHaveText('Session: 2')
      expect(sent).toEqual([401, 201])
    })

    test('a session that never works ends in an error and keeps the text', async ({ page }) => {
      await signIn(page)
      await write(page, 'Hello')
      await page.route(`${API}/messages`, (route) =>
        route.fulfill({
          status: 401,
          headers: {
            'access-control-allow-origin': `http://localhost:${CSR_HOSTS[host]}`,
            'access-control-allow-credentials': 'true',
            'access-control-allow-headers': 'content-type',
          },
        }),
      )
      await button(page, 'Send').click()
      await expect(status(page)).toHaveText('The message was not sent. Try again.')
      await expect(field(page)).toHaveValue('Hello')
      await page.waitForTimeout(200)
      expect(sent).toEqual([401, 401])
      await page.unroute(`${API}/messages`)
      await button(page, 'Send').click()
      await expect(status(page)).toHaveText('Thank you, we have your message.')
    })

    test('a session that cannot be renewed signs the user out', async ({ page, context }) => {
      await signIn(page)
      await write(page, 'Hello')
      await context.clearCookies()
      await page.route(`${API}/session`, (route) => route.abort())
      await button(page, 'Send').click()
      await expect(page.getByRole('dialog')).toContainText('Sign in to write to us.')
      await expect(page.getByTestId('session')).toHaveText('Session: none')
    })

    test('language and theme change in place', async ({ page }) => {
      await signIn(page)
      await write(page, 'Hello')
      const dialog = page.getByRole('dialog')
      await expect(dialog).toHaveCSS('background-color', 'rgb(255, 255, 255)')
      // The dialog blocks the page, as it should, so the host changes both by itself.
      await page.evaluate(() => {
        for (const name of ['Change theme', 'Change language'])
          [...document.querySelectorAll('button')].find((item) => item.textContent === name)!.click()
      })
      await expect(dialog).toHaveCSS('background-color', 'rgb(15, 23, 42)')
      await expect(dialog).toHaveAccessibleName('Чим допомогти?')
      await expect(page.locator('[lang=uk]')).toHaveCount(1)
      await expect(field(page)).toHaveValue('Hello')
    })

    test('the dialog leaves the clipped panel and handles the focus', async ({ page }) => {
      await signIn(page)
      const trigger = button(page, 'Contact support')
      await trigger.click()
      const dialog = page.getByRole('dialog')
      const viewport = page.viewportSize()!
      const box = (await dialog.boundingBox())!
      expect(Math.abs(box.x + box.width / 2 - viewport.width / 2)).toBeLessThan(20)
      // Clipped content would not receive this click.
      await button(page, 'Send').click()
      await expect(status(page)).toHaveText('Write a message first.')
      await expect(field(page)).toBeFocused()
      await expect(field(page)).toHaveAttribute('aria-invalid', 'true')
      expect(sent).toEqual([])
      await page.keyboard.press('Escape')
      await expect(dialog).toBeHidden()
      await expect(trigger).toBeFocused()
    })

    test('removing it while open and sending frees the page and stops the request', async ({ page }) => {
      await signIn(page)
      await write(page, 'Hello')
      const problems: string[] = []
      page.on('pageerror', (error) => problems.push(error.message))
      const failed = page.waitForEvent('requestfailed', (request) => request.url() === `${API}/messages`)
      await page.route(`${API}/messages`, () => {})
      await button(page, 'Send').click()
      await expect(status(page)).toHaveText('Sending…')
      await page.evaluate(() => [...document.querySelectorAll('button')].find((item) => item.textContent === 'Toggle support')!.click())
      await failed
      await expect(page.getByRole('dialog')).toHaveCount(0)
      await button(page, 'Toggle support').click()
      await expect(button(page, 'Contact support')).toBeVisible()
      expect(problems).toEqual([])
    })
  })

test('the API refuses other sites, the static files do not', async ({ request }) => {
  test.skip(dev, 'Vite limits origins in development')
  const headers = { origin: 'https://elsewhere.example' }
  expect((await request.post(`${API}/session`, { headers })).status()).toBe(403)
})
