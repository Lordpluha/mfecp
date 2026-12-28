import type { RemoteComponent, ServerComponent } from '@lordpluha/mfecp-core'
import { afterEach, describe, expect, it, vi } from 'vitest'

/**
 * The component that every adapter exposes in these tests:
 *
 * - renders `<button title={id}>{text}</button>`, where `id` comes from the framework's `useId`, if it has one;
 * - a click emits `rate` with 5, but throws if `text` is `bad click`;
 * - rendering throws if `text` is `bad render`.
 */
export interface CardContract {
  props: { text: string }
  events: { rate: number }
}
export const CARD = { name: 'Card', events: { rate: true } } as const

export interface RemoteTraits {
  /** What the id of a mount looks like. `false` for Angular, which has no `useId`. */
  ids?: RegExp | false
  /** HTML that the server build renders for `{ text: 'a' }` with the id `s1`, if the browser build can hydrate it. */
  serverHtml?: string
}

export function testRemote(card: RemoteComponent<CardContract>, { ids = /mfecp-\w{6,}/, serverHtml }: RemoteTraits = {}) {
  const controllers: AbortController[] = []

  async function mount(text = 'a', { html = '', hydrateId }: { html?: string; hydrateId?: string } = {}) {
    const target = document.createElement('div')
    target.innerHTML = html
    document.body.append(target)
    const existing = target.querySelector('button')
    const controller = new AbortController()
    controllers.push(controller)
    const emit = vi.fn()
    const onError = vi.fn()
    const mounting = Promise.resolve(card.mount(target, { props: { text }, emit, onError, signal: controller.signal, ...(hydrateId && { hydrateId }) }))
    return { target, controller, emit, onError, mounting, existing, button: () => target.querySelector('button') }
  }
  async function mounted(...args: Parameters<typeof mount>) {
    const started = await mount(...args)
    return { ...started, instance: await started.mounting }
  }

  afterEach(() => {
    for (const controller of controllers.splice(0)) controller.abort()
    document.body.replaceChildren()
    vi.restoreAllMocks()
  })

  describe('remote', () => {
    it('describes itself', () => {
      expect(card.protocol).toBe('0.1')
      expect(card.meta).toMatchObject({ name: 'Card', events: ['rate'] })
      expect(card.meta.hydrates ?? false).toBe(serverHtml !== undefined)
    })

    it('is complete when `mount` resolves', async () => {
      const spies = [vi.spyOn(console, 'error'), vi.spyOn(console, 'warn')]
      const { button } = await mounted('hello')
      expect(button()?.textContent).toBe('hello')
      for (const spy of spies) expect(spy).not.toHaveBeenCalled()
    })

    it('updates in place', async () => {
      const { button, instance } = await mounted('a')
      const before = button()
      await instance.update({ text: 'b' })
      await vi.waitFor(() => expect(button()?.textContent).toBe('b'))
      expect(button()).toBe(before)
    })

    it('forwards events, also after an update', async () => {
      const { button, instance, emit } = await mounted()
      button()!.click()
      expect(emit).toHaveBeenCalledExactlyOnceWith('rate', 5)
      await instance.update({ text: 'b' })
      await vi.waitFor(() => expect(button()?.textContent).toBe('b'))
      button()!.click()
      expect(emit).toHaveBeenCalledTimes(2)
    })

    it('leaves nothing behind', async () => {
      const { target, instance, onError } = await mounted()
      await instance.unmount()
      expect(target.querySelector('button')).toBeNull()
      expect(() => instance.update({ text: 'too late' })).not.toThrow()
      expect(target.querySelector('button')).toBeNull()
      expect(onError).not.toHaveBeenCalled()
    })

    it('reports a failing first render', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {})
      const { onError, mounting, controller, target } = await mount('bad render')
      const rejected = vi.fn()
      mounting.catch(rejected)
      await vi.waitFor(() => expect(onError.mock.calls.length + rejected.mock.calls.length).toBeGreaterThan(0))
      expect((onError.mock.calls[0] ?? rejected.mock.calls[0])![0]).toMatchObject({ message: expect.stringContaining('bad render') })
      controller.abort()
      await vi.waitFor(() => expect(target.querySelector('button')).toBeNull())
    })

    it('reports a failing update', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {})
      const { instance, onError } = await mounted()
      await instance.update({ text: 'bad render' })
      await vi.waitFor(() => expect(onError).toHaveBeenCalled())
      expect(onError.mock.calls[0]![0]).toMatchObject({ message: expect.stringContaining('bad render') })
    })

    it('survives a failing click', async () => {
      const log = vi.spyOn(console, 'error').mockImplementation(() => {})
      const caught = vi.fn()
      // Svelte throws the error again in a microtask, for the browser to report.
      vi.spyOn(globalThis, 'queueMicrotask').mockImplementation((callback) => void Promise.resolve().then(callback).catch(caught))
      const { button, instance, onError, emit } = await mounted('bad click')
      try {
        button()!.click()
      } catch (error) {
        // A browser would report what a listener throws. happy-dom passes it on.
        caught(error)
      }
      await vi.waitFor(() => expect(log.mock.calls.length + caught.mock.calls.length).toBeGreaterThan(0))
      expect(onError).not.toHaveBeenCalled()
      await instance.update({ text: 'fine' })
      await vi.waitFor(() => expect(button()?.textContent).toBe('fine'))
      button()!.click()
      expect(emit).toHaveBeenCalledOnce()
    })

    it.runIf(ids)('gives every mount ids of its own', async () => {
      const [a, b] = [await mounted(), await mounted()]
      expect(a.button()!.title).toMatch(ids as RegExp)
      expect(a.button()!.title).not.toBe(b.button()!.title)
    })

    it.runIf(serverHtml)('takes over the HTML of the server', async () => {
      const log = vi.spyOn(console, 'error')
      const warn = vi.spyOn(console, 'warn')
      const { button, existing, instance, emit, onError } = await mounted('a', { html: serverHtml!, hydrateId: 's1' })
      expect(existing).not.toBeNull()
      expect(button()).toBe(existing)
      button()!.click()
      expect(emit).toHaveBeenCalledExactlyOnceWith('rate', 5)
      await instance.update({ text: 'b' })
      await vi.waitFor(() => expect(button()?.textContent).toBe('b'))
      expect(button()).toBe(existing)
      for (const spy of [log, warn, onError]) expect(spy).not.toHaveBeenCalled()
      await instance.unmount()
      expect(button()).toBeNull()
    })
  })
}

export function testServer(card: ServerComponent<CardContract>, { ids = /s1/, serverHtml }: RemoteTraits = {}) {
  describe('server', () => {
    it('describes itself', () => {
      expect(card.protocol).toBe('0.1')
      expect(card.meta).toMatchObject({ name: 'Card', events: ['rate'] })
      expect(card.meta.hydrates ?? false).toBe(serverHtml !== undefined)
    })

    it('renders to HTML', async () => {
      const html = await card.render({ text: 'a <b>' }, { id: 's1' })
      expect(html).toMatch(/<button[^>]*>a &lt;b(?:>|&gt;)<\/button>/)
      expect(html).not.toContain('<script')
      if (ids) expect(/title="([^"]*)"/.exec(html)?.[1]).toMatch(ids)
    })

    it.runIf(serverHtml)('renders what the browser build expects', async () => {
      expect(await card.render({ text: 'a' }, { id: 's1' })).toBe(serverHtml)
    })

    it('fails if the component fails', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {})
      await expect((async () => card.render({ text: 'bad render' }, { id: 's1' }))()).rejects.toThrow('bad render')
      vi.restoreAllMocks()
    })
  })
}
