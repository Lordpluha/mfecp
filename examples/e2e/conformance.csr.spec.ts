// The rules of spec/draft-0.md, one side at a time: hosts get a remote that records every call, and
// remotes are driven by a bare page. An implementation in any framework has to pass these.
import { expect, type Page, type Route, test } from '@playwright/test'
import { CSR_HOSTS, REMOTES } from './servers.ts'

const button = (page: Page, name: string) => page.getByRole('button', { name })

interface Call {
  type: 'mount' | 'update' | 'unmount' | 'abort'
  id: number
  props?: object
  /** Of the target, when it was mounted. */
  empty?: boolean
  connected?: boolean
}
interface Probe {
  calls: Call[]
  /** Contexts of all mounts. */
  contexts: Array<{ emit(name: string, payload: unknown): void; onError(error: unknown): void }>
  /** Lets a mount that waits continue. */
  release?: () => void
}
declare global {
  interface Window {
    probe: Probe
  }
}

/** A remote without a framework. With `slow`, mounts wait for `probe.release()`. */
const PROBE = (slow: boolean) => `
const probe = (window.probe ??= { calls: [], contexts: [] })
export default {
  protocol: '0.1',
  meta: { name: 'ReviewCard', events: ['rate'] },
  async mount(target, context) {
    const id = probe.contexts.push(context) - 1
    const log = (type, more) => probe.calls.push({ type, id, ...more })
    log('mount', { props: { ...context.props }, empty: target.childNodes.length === 0, connected: target.isConnected })
    context.signal.addEventListener('abort', () => log('abort'))
    ${slow ? 'await new Promise((resolve) => (probe.release = resolve))' : ''}
    target.innerHTML = '<article data-testid="card">Probe</article>'
    return {
      update: (props) => log('update', { props: { ...props } }),
      unmount: () => { log('unmount'); target.innerHTML = '' },
    }
  },
}`

async function openWithProbe(page: Page, port: number, slow = false) {
  const headers = { 'access-control-allow-origin': '*' }
  const components = { ReviewCard: { entry: './probe.js', css: [] } }
  await page.route('http://localhost:4299/**', (route) =>
    route.request().url().endsWith('.json')
      ? route.fulfill({ headers, json: { protocol: '0.1', name: 'probe', version: '1', components } })
      : route.fulfill({ headers, contentType: 'text/javascript', body: PROBE(slow) }),
  )
  await page.goto(`http://localhost:${port}/?remote=offline`)
}
/** Calls since the last mount. React mounts twice in development. */
const calls = (page: Page) =>
  page.evaluate(() => {
    const all = window.probe?.calls ?? []
    const last = all.findLast((call) => call.type === 'mount')
    return all.filter((call) => call.id === last?.id)
  })
const types = async (page: Page) => (await calls(page)).map((call) => call.type)
/** Enough for a wrong call to show up. */
const settle = (page: Page) => page.waitForTimeout(150)

for (const [host, port] of Object.entries(CSR_HOSTS))
  test.describe(`host: ${host}`, () => {
    test('passes snapshots of the props, and only when they change', async ({ page }) => {
      await openWithProbe(page, port)
      await expect(page.getByTestId('card')).toBeVisible()
      expect(await calls(page)).toEqual([
        { type: 'mount', id: expect.any(Number), props: { product: 'Turntable', note: 'Sale' }, empty: true, connected: true },
      ])
      // The host renders again, with the same props.
      await page.evaluate(() => window.probe.contexts.at(-1)!.emit('rate', { stars: 2 }))
      await expect(page.getByTestId('last')).toHaveText('Last rating: 2')
      await settle(page)
      expect(await types(page)).toEqual(['mount'])
      await button(page, 'Toggle note').click()
      await expect.poll(async () => (await calls(page)).slice(1).map((call) => call.props)).toEqual([{ product: 'Turntable' }])
    })

    test('holds updates until the mount has settled, and applies the newest', async ({ page }) => {
      await openWithProbe(page, port, true)
      await expect.poll(() => types(page)).toEqual(['mount'])
      await expect(page.getByText('Loading reviews…')).toBeVisible()
      await button(page, 'Toggle note').click()
      await button(page, 'Next product').click()
      await settle(page)
      expect(await types(page)).toEqual(['mount'])
      await page.evaluate(() => window.probe.release!())
      await expect.poll(async () => (await calls(page)).slice(1).map((call) => call.props)).toEqual([{ product: 'Amplifier' }])
      await expect(page.getByText('Loading reviews…')).toHaveCount(0)
    })

    test('aborts and releases a mount that it no longer needs', async ({ page }) => {
      await openWithProbe(page, port, true)
      await expect.poll(() => types(page)).toEqual(['mount'])
      await button(page, 'Toggle card').click()
      await expect.poll(() => types(page)).toEqual(['mount', 'abort'])
      await page.evaluate(() => window.probe.release!())
      await expect.poll(() => types(page)).toEqual(['mount', 'abort', 'unmount'])
    })

    test('unmounts once, and then ignores the remote', async ({ page }) => {
      await openWithProbe(page, port)
      await expect(page.getByTestId('card')).toBeVisible()
      await button(page, 'Toggle card').click()
      await expect.poll(async () => (await types(page)).sort()).toEqual(['abort', 'mount', 'unmount'])
      await page.evaluate(() => {
        const context = window.probe.contexts.at(-1)!
        context.emit('rate', { stars: 1 })
        context.onError(new Error('late'))
      })
      await button(page, 'Next product').click()
      await settle(page)
      await expect(page.getByTestId('last')).toHaveText('Last rating: none')
      await expect(page.getByRole('alert')).toHaveCount(0)
      expect((await types(page)).sort()).toEqual(['abort', 'mount', 'unmount'])
    })

    test('shows a late error, releases the mount and can retry', async ({ page }) => {
      await openWithProbe(page, port)
      await expect(page.getByTestId('card')).toBeVisible()
      await page.evaluate(() => window.probe.contexts.at(-1)!.onError(new Error('late')))
      await expect(page.getByRole('alert')).toContainText('REMOTE_FAILED')
      expect((await types(page)).filter((type) => type === 'unmount')).toHaveLength(1)
      await button(page, 'Retry').click()
      await expect(page.getByTestId('card')).toBeVisible()
      expect(await calls(page)).toMatchObject([{ type: 'mount', props: { product: 'Speaker' }, empty: true }])
    })
  })

for (const [remote, port] of Object.entries(REMOTES))
  test(`remote: ${remote}`, async ({ page }) => {
    const manifest = `http://localhost:${port}/mfecp/manifest.json`
    // The page of a host, because development servers check the origin, but without the host's scripts.
    const scripts = (route: Route) => (route.request().resourceType() === 'script' ? route.abort() : route.continue())
    await page.route('**/*', scripts)
    await page.goto(`http://localhost:${CSR_HOSTS.vue}/`)
    await page.unroute('**/*', scripts)
    await page.evaluate(() => {
      document.body.innerHTML = '<main></main>'
    })
    const result = await page.evaluate(async (manifest) => {
      const main = document.querySelector('main')!
      const { components } = await (await fetch(manifest)).json()
      const { default: component } = await import(new URL(components.ReviewCard.entry, manifest).href)
      const afterImport = document.body.innerHTML
      const errors: string[] = []
      const events: unknown[] = []
      const mount = async (props: object) => {
        const target = main.appendChild(document.createElement('div'))
        const instance = await component.mount(target, {
          props,
          emit: (...event: unknown[]) => events.push(event),
          onError: (error: unknown) => errors.push(String(error)),
          signal: new AbortController().signal,
        })
        const text = (id: string) => target.querySelector(`[data-testid=${id}]`)?.textContent?.trim()
        return { target, instance, text }
      }
      const until = async (check: () => boolean) => {
        for (let i = 0; i < 100 && !check(); i++) await new Promise((resolve) => setTimeout(resolve, 20))
        return check()
      }
      const a = await mount({ product: 'A', note: 'Sale' })
      const settled = a.text('product')
      const b = await mount({ product: 'B' })
      a.instance.update({ product: 'C' })
      const updated = await until(() => a.text('product') === 'Rate C' && a.text('note') === 'No note')
      const independent = b.text('product')
      ;[...a.target.querySelectorAll('button')].find((item) => /4 stars/.test(item.ariaLabel ?? item.textContent!))!.click()
      const sent = await until(() => events.length === 1)
      await a.instance.unmount()
      const released = await until(() => a.target.childElementCount === 0)
      const other = b.text('product')
      const before = errors.length
      b.instance.update({ product: 'crash' })
      const reported = await until(() => errors.length > 0)
      return {
        afterImport, settled, updated, independent, sent, events, released, other, before, reported,
        meta: component.meta.events, protocol: component.protocol,
      }
    }, manifest)
    expect(result).toEqual({
      protocol: '0.1',
      meta: ['rate'],
      afterImport: '<main></main>',
      settled: 'Rate A',
      updated: true,
      independent: 'Rate B',
      sent: true,
      events: [['rate', { stars: 4 }]],
      released: true,
      other: 'Rate B',
      before: 0,
      reported: true,
    })
  })
