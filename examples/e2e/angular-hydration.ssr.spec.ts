import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { expect, type Page, test } from '@playwright/test'
import { dev, RENDERING_REMOTES } from './servers.ts'

// Several hydrated Angular components on one page, in a host without a framework.
test.skip(process.env.PREVIOUS_SIDE === 'remote', 'releases before 0.7 do not hydrate')

const remote = `http://localhost:${RENDERING_REMOTES.angular}`
const manifest = `${remote}/mfecp/manifest.json`

type Card = { id: string; name?: 'ReviewCard' | 'Questions'; props: object; server: boolean }

async function open(page: Page, cards: Card[]) {
  const problems: string[] = []
  page.on('pageerror', (error) => problems.push(error.message))
  page.on('console', (message) => void (/error|warning/.test(message.type()) && problems.push(message.text())))
  const { components } = await (await page.request.get(manifest)).json()
  const hosts = await Promise.all(
    cards.map(async ({ id, name = 'ReviewCard', props, server }) => {
      if (!server) return `<section id="${id}"></section>`
      const response = await page.request.post(new URL(components[name].render, manifest).href, {
        data: { protocol: '0.1', id, props },
      })
      expect(response.status()).toBe(200)
      return `<section id="${id}"><div data-mfecp-root="${id}">${(await response.json()).html}</div></section>`
    }),
  )
  const script = `
    import { createSession, createTarget, loadRemoteComponent } from '/core/index.js'
    const cards = ${JSON.stringify(cards)}
    const { components } = ${JSON.stringify({ components })}
    const manifest = ${JSON.stringify(manifest)}
    window.events = []
    window.sessions = {}
    window.start = () => Promise.all(cards.map(({ id, name = 'ReviewCard', props, server }) => new Promise((onReady, onError) => {
      const ssr = server ? { id, entry: new URL(components[name].entry, manifest).href, markup: '', props } : undefined
      window.sessions[id] = createSession({
        target: createTarget(document.getElementById(id), ssr), props, ssr, onReady, onError,
        load: () => loadRemoteComponent({ manifest, name }),
        onEvent: (event, payload) => window.events.push([id, event, payload]),
      })
    })))`
  const html = `<!doctype html><title>t</title><link rel="icon" href="data:,"><body>${hosts.join('')}<script type="module">${script}</script></body>`
  // A real server: Chromium refuses requests to localhost from a page that Playwright made up.
  const server = createServer(async (request, response) => {
    const module = /^\/core\/([\w-]+\.js)$/.exec(request.url!)?.[1]
    response.setHeader('content-type', module ? 'text/javascript' : 'text/html')
    response.end(module ? await readFile(new URL(`../../packages/core/dist/${module}`, import.meta.url)) : html)
  })
  await new Promise<void>((resolve) => server.listen(0, resolve))
  page.on('close', () => server.close())
  await page.goto(`http://localhost:${(server.address() as AddressInfo).port}/`)
  await page.waitForFunction('window.start')
  return problems
}
/** Marks every element of the server, to count those that survive. */
const mark = (page: Page) =>
  page.evaluate(() => {
    const all = [...document.querySelectorAll('section [data-testid=card], section [data-testid=card] *')]
    for (const element of all) Object.assign(element, { fromServer: true })
    return all.length
  })
const kept = (page: Page) =>
  page.evaluate(() => [...document.querySelectorAll('section *')].filter((element) => 'fromServer' in element).length)
const start = (page: Page) => page.evaluate('window.start().then(() => undefined)')

const first: Card = { id: 'a', props: { product: 'Turntable', note: 'Sale' }, server: true }
const second: Card = { id: 'b', props: { product: 'Amplifier' }, server: true }

test('two Angular components keep every element and work apart', async ({ page }) => {
  const problems = await open(page, [first, second])
  const count = await mark(page)
  expect(count).toBeGreaterThan(20)
  await start(page)
  expect(await kept(page)).toBe(count)
  await expect(page.getByTestId('card')).toHaveCount(2)
  await page.locator('#b').getByRole('button', { name: '4 stars' }).click()
  expect(await page.evaluate('window.events')).toEqual([['b', 'rate', { stars: 4 }]])
  await expect(page.locator('#a').getByRole('button', { name: '4 stars' })).toHaveAttribute('aria-pressed', 'false')
  await page.evaluate(`window.sessions.a.update({ product: 'Speaker' })`)
  await expect(page.locator('#a').getByTestId('product')).toHaveText('Rate Speaker')
  await expect(page.locator('#a').getByTestId('note')).toHaveText('No note')
  await expect(page.locator('#b').getByTestId('product')).toHaveText('Rate Amplifier')
  // A block that did not exist on the server.
  await page.locator('#b').getByRole('button', { name: 'Show details' }).click()
  await expect(page.locator('#b').getByTestId('details')).toBeVisible()
  await page.evaluate('window.sessions.a.dispose()')
  await expect(page.locator('#a').getByTestId('card')).toHaveCount(0)
  await expect(page.locator('#b').getByTestId('card')).toHaveCSS('display', 'grid')
  await page.locator('#b').getByRole('button', { name: '2 stars' }).click()
  expect(await page.evaluate('window.events.length')).toBe(2)
  expect(problems).toEqual([])
})

test('data of the server is used once, and typed text stays', async ({ page }) => {
  const requests: string[] = []
  page.on('request', (request) => void (request.url().endsWith('/questions.json') && requests.push(request.url())))
  const problems = await open(page, [{ id: 'q', name: 'Questions', props: { heading: 'Questions' }, server: true }])
  await expect(page.getByRole('listitem').first()).toHaveText('Does it play 78 rpm?')
  const field = page.getByRole('textbox', { name: 'Your question' })
  await field.fill('Is it heavy?')
  await start(page)
  await expect(field).toHaveValue('Is it heavy?')
  await expect(field).toBeFocused()
  await page.getByRole('button', { name: 'Ask' }).click()
  expect(await page.evaluate('window.events')).toEqual([['q', 'ask', { text: 'Is it heavy?' }]])
  await expect(page.getByRole('listitem')).toHaveCount(2)
  // Vite's server forbids caching, and Angular then does not keep the response either.
  if (!dev) expect(requests).toEqual([])
  requests.length = 0
  // From now on the component asks its API again.
  await page.getByRole('button', { name: 'Reload' }).click()
  await expect.poll(() => requests.length).toBe(1)
  await expect(page.getByRole('listitem')).toHaveCount(2)
  expect(problems).toEqual([])
})

test('focus survives hydration', async ({ page }) => {
  await open(page, [first])
  const button = page.getByRole('button', { name: '3 stars' })
  await button.focus()
  await start(page)
  await expect(button).toBeFocused()
})

test('a component without server HTML mounts next to a hydrated one', async ({ page }) => {
  const problems = await open(page, [first, { ...second, server: false }])
  const count = await mark(page)
  await start(page)
  expect(await kept(page)).toBe(count)
  await expect(page.locator('#b').getByTestId('product')).toHaveText('Rate Amplifier')
  expect(problems).toEqual([])
})

test('HTML that lost its comments on the way is replaced', async ({ page }) => {
  await open(page, [first, second])
  await mark(page)
  await page.evaluate(() => {
    const walker = document.createTreeWalker(document.querySelector('#a')!, NodeFilter.SHOW_COMMENT)
    const comments: Comment[] = []
    while (walker.nextNode()) comments.push(walker.currentNode as Comment)
    for (const comment of comments) comment.remove()
  })
  await start(page)
  await expect(page.locator('#a').getByTestId('card')).toHaveCount(1)
  await page.locator('#a').getByRole('button', { name: '4 stars' }).click()
  expect(await page.evaluate('window.events')).toEqual([['a', 'rate', { stars: 4 }]])
  const survived = (id: string) => page.locator(id).getByTestId('card').evaluate((card) => 'fromServer' in card)
  expect([await survived('#a'), await survived('#b')]).toEqual([false, true])
})
