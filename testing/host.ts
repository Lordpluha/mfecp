import type {
  AnyProps,
  LoadOptions,
  MountContext,
  RemoteComponent,
  RemoteReference,
  ServerRendered,
} from '@lordpluha/mfecp-core'
import { afterEach, describe, expect, it, vi } from 'vitest'

export interface TestContract {
  props: { n: number; label?: string }
  events: { ping: number }
}

/** What a host renders in these tests. The driver of an adapter turns it into the framework's own form. */
export interface HostInput {
  /** Props and event handlers together, such as `{ n: 1, onPing() {} }`. */
  all: AnyProps
  ssr?: ServerRendered
  /** With slots, the host shows `<i>loading</i>`, and `<button>` with the error's code that calls `retry`. */
  slots?: boolean
}

export interface HostDriver {
  /** Creates the remote component and renders it into `container`. */
  render(
    container: HTMLElement,
    reference: RemoteReference<TestContract>,
    options: LoadOptions | undefined,
    input: HostInput,
  ): Promise<{ set(input: HostInput): Promise<void> | void; unmount(): Promise<void> | void }>
}

let count = 0

/** A remote whose every call is recorded. It shows its props as JSON. */
function createRemote({ hydrates = false }: { hydrates?: boolean } = {}) {
  const url = `https://remote.test/${++count}/manifest.json`
  const manifest = { protocol: '0.1', name: 'remote', version: '1', components: { Card: { entry: './card.js', css: [] } } }
  vi.stubGlobal('fetch', async () => Response.json(manifest))
  const contexts: Array<MountContext<TestContract>> = []
  const targets: HTMLElement[] = []
  const update = vi.fn()
  const unmount = vi.fn()
  const state: { failure?: Error; gate?: Promise<void> } = {}
  const component: RemoteComponent<TestContract> = {
    protocol: '0.1',
    meta: { name: 'Card', events: ['ping'], hydrates },
    async mount(target, context) {
      contexts.push(context)
      targets.push(target)
      await state.gate
      if (state.failure) throw state.failure
      if (!context.hydrateId) target.textContent = JSON.stringify(context.props)
      return { update, unmount }
    },
  }
  const importModule = vi.fn(async () => ({ default: component }))
  return { reference: { manifest: url, name: 'Card' }, entry: `https://remote.test/${count}/card.js`, contexts, targets, update, unmount, state, importModule }
}

/** What every host entry exports from the core. */
type Exports = Pick<typeof import('@lordpluha/mfecp-core'), 'observeRemotes' | 'preloadRemoteComponent'>

/** What every host adapter has to do. The rules of the session itself have tests in the core. */
export function testHost(driver: HostDriver, { observeRemotes, preloadRemoteComponent }: Exports) {
  const cleanups: Array<() => Promise<void> | void> = []

  async function setup(input: HostInput, given: { hydrates?: boolean; gate?: Promise<void>; failure?: Error; options?: LoadOptions } = {}) {
    const remote = createRemote(given)
    Object.assign(remote.state, { gate: given.gate, failure: given.failure })
    const container = document.createElement('main')
    document.body.append(container)
    const host = await driver.render(container, remote.reference, { importModule: remote.importModule, ...given.options }, input)
    let mounted = true
    const unmount = async () => {
      if (mounted) await host.unmount()
      mounted = false
    }
    cleanups.push(unmount, () => container.remove())
    const element = () => container.querySelector<HTMLElement>('[data-mfecp]')!
    const ready = () => vi.waitFor(() => expect(element().hidden).toBe(false))
    return { ...remote, remoteUnmount: remote.unmount, set: host.set, unmount, container, element, ready }
  }

  afterEach(async () => {
    for (const cleanup of cleanups.splice(0)) await cleanup()
    vi.unstubAllGlobals()
  })

  describe('host', () => {
    it('shows the fallback until the remote has rendered', async () => {
      const gate = Promise.withResolvers<void>()
      const host = await setup({ all: { n: 1 }, slots: true }, { gate: gate.promise })
      await vi.waitFor(() => expect(host.contexts).toHaveLength(1))
      expect(host.element().dataset.mfecp).toBe('Card')
      expect(host.element().hidden).toBe(true)
      expect(host.container.querySelector('i')?.textContent).toBe('loading')
      gate.resolve()
      await host.ready()
      expect(host.container.querySelector('i')).toBeNull()
      expect(host.element().textContent).toBe('{"n":1}')
      expect(host.container.querySelector('button')).toBeNull()
    })

    it('mounts what was preloaded without another request for the manifest', async () => {
      const remote = createRemote()
      const request = vi.fn(fetch)
      vi.stubGlobal('fetch', request)
      const options = { importModule: remote.importModule }
      await preloadRemoteComponent(remote.reference, options)
      expect(remote.importModule).toHaveBeenCalledOnce()
      const container = document.createElement('main')
      document.body.append(container)
      const host = await driver.render(container, remote.reference, options, { all: { n: 1 } })
      cleanups.push(() => host.unmount(), () => container.remove())
      await vi.waitFor(() => expect(remote.contexts).toHaveLength(1))
      expect(request).toHaveBeenCalledOnce()
    })

    it('reports its mounts and failures', async () => {
      const listener = vi.fn()
      cleanups.push(observeRemotes(listener))
      const host = await setup({ all: { n: 1 } })
      await host.ready()
      expect(listener).toHaveBeenCalledExactlyOnceWith({ reference: host.reference, durationMs: expect.any(Number), mounted: true })
      host.contexts[0]!.onError(new Error('late'))
      await vi.waitFor(() => expect(listener).toHaveBeenCalledTimes(2))
      expect(listener).toHaveBeenLastCalledWith(expect.objectContaining({ reference: host.reference, mounted: true, error: expect.objectContaining({ code: 'REMOTE_FAILED' }) }))
    })

    it('works without a fallback', async () => {
      const host = await setup({ all: { n: 1 } })
      expect(host.container.textContent).not.toContain('loading')
      await host.ready()
      expect(host.element().textContent).toBe('{"n":1}')
    })

    it('sends props but neither handlers nor its own options', async () => {
      const host = await setup({ all: { n: 1, label: 'a', onPing() {} }, slots: true })
      await host.ready()
      expect(host.contexts[0]!.props).toEqual({ n: 1, label: 'a' })
    })

    it('mounts into an element of its own', async () => {
      const host = await setup({ all: { n: 1 } })
      await host.ready()
      expect(host.targets[0]!.parentElement).toBe(host.element())
    })

    it('updates the remote when a prop changes, and only then', async () => {
      const host = await setup({ all: { n: 1 } })
      await host.ready()
      await host.set({ all: { n: 1 } })
      expect(host.update).not.toHaveBeenCalled()
      await host.set({ all: { n: 2 } })
      await vi.waitFor(() => expect(host.update).toHaveBeenCalledExactlyOnceWith({ n: 2 }))
      await host.set({ all: { n: 2 } })
      expect(host.update).toHaveBeenCalledOnce()
      await host.set({ all: { n: 1 } })
      await vi.waitFor(() => expect(host.update).toHaveBeenLastCalledWith({ n: 1 }))
      expect(host.importModule).toHaveBeenCalledOnce()
      expect(host.contexts).toHaveLength(1)
    })

    it('applies a change that happens while the remote mounts', async () => {
      const gate = Promise.withResolvers<void>()
      const host = await setup({ all: { n: 1 } }, { gate: gate.promise })
      await vi.waitFor(() => expect(host.contexts).toHaveLength(1))
      await host.set({ all: { n: 2 } })
      gate.resolve()
      await host.ready()
      expect(host.update).toHaveBeenCalledExactlyOnceWith({ n: 2 })
    })

    it('calls the newest handler, without a mount or an update', async () => {
      const first = vi.fn()
      const second = vi.fn()
      const host = await setup({ all: { n: 1, onPing: first } })
      await host.ready()
      host.contexts[0]!.emit('ping', 1)
      expect(first).toHaveBeenCalledExactlyOnceWith(1)
      await host.set({ all: { n: 1, onPing: second } })
      host.contexts[0]!.emit('ping', 2)
      expect(first).toHaveBeenCalledOnce()
      expect(second).toHaveBeenCalledExactlyOnceWith(2)
      expect(host.update).not.toHaveBeenCalled()
      expect(host.contexts).toHaveLength(1)
    })

    it('ignores events without a handler', async () => {
      const host = await setup({ all: { n: 1 } })
      await host.ready()
      expect(() => host.contexts[0]!.emit('ping', 1)).not.toThrow()
    })

    it('unmounts the remote together with the host', async () => {
      const onPing = vi.fn()
      const host = await setup({ all: { n: 1, onPing } })
      await host.ready()
      const target = host.targets[0]!
      await host.unmount()
      await vi.waitFor(() => expect(host.remoteUnmount).toHaveBeenCalledOnce())
      await vi.waitFor(() => expect(host.contexts[0]!.signal.aborted).toBe(true))
      expect(target.isConnected).toBe(false)
      expect(target.parentElement).toBeNull()
      host.contexts[0]!.emit('ping', 1)
      expect(onPing).not.toHaveBeenCalled()
    })

    it('shows an error and can retry', async () => {
      const host = await setup({ all: { n: 1 }, slots: true }, { failure: new Error('broken') })
      const button = await vi.waitFor(() => {
        const found = host.container.querySelector('button')
        expect(found).not.toBeNull()
        return found!
      })
      expect(button.textContent).toBe('REMOTE_FAILED')
      expect(host.element().hidden).toBe(true)
      expect(host.container.querySelector('i')).toBeNull()

      const gate = Promise.withResolvers<void>()
      Object.assign(host.state, { failure: undefined, gate: gate.promise })
      await host.set({ all: { n: 3 }, slots: true })
      button.click()
      await vi.waitFor(() => expect(host.contexts).toHaveLength(2))
      expect(host.container.querySelector('i')?.textContent).toBe('loading')
      expect(host.container.querySelector('button')).toBeNull()
      gate.resolve()
      await host.ready()
      expect(host.element().textContent).toBe('{"n":3}')
      expect(host.element().children).toHaveLength(1)
      expect(host.contexts[1]!.props).toEqual({ n: 3 })
    })

    it('can retry more than once', async () => {
      const host = await setup({ all: { n: 1 }, slots: true }, { failure: new Error('broken') })
      for (let attempts = 1; attempts <= 3; attempts++) {
        await vi.waitFor(() => {
          expect(host.contexts).toHaveLength(attempts)
          expect(host.container.querySelector('button')).not.toBeNull()
        })
        host.container.querySelector('button')!.click()
      }
      await vi.waitFor(() => expect(host.contexts).toHaveLength(4))
    })

    it('fails quietly without an error slot', async () => {
      const host = await setup({ all: { n: 1 } }, { failure: new Error('broken') })
      await vi.waitFor(() => expect(host.contexts[0]!.signal.aborted).toBe(true))
      expect(host.element().hidden).toBe(true)
      expect(host.container.textContent?.trim()).toBe('')
    })

    it('shows an error that the remote reports later', async () => {
      const host = await setup({ all: { n: 1 }, slots: true })
      await host.ready()
      host.contexts[0]!.onError(new Error('late'))
      await vi.waitFor(() => expect(host.container.querySelector('button')).not.toBeNull())
      expect(host.element().hidden).toBe(true)
    })

    it('gives up after the given time', async () => {
      const host = await setup({ all: { n: 1 }, slots: true }, { gate: new Promise(() => {}), options: { timeoutMs: 20 } })
      await vi.waitFor(() => expect(host.container.querySelector('button')?.textContent).toBe('TIMEOUT'))
    })

    describe('with server-rendered HTML', () => {
      const ssrFor = (entry: string): ServerRendered => ({
        id: 'a1',
        entry,
        markup: '<div data-mfecp-root="a1">from the server</div>',
        props: { n: 1 },
      })

      it('shows it at once and lets the remote take it over', async () => {
        const gate = Promise.withResolvers<void>()
        const entry = `https://remote.test/${count + 1}/card.js`
        const host = await setup({ all: { n: 1 }, ssr: ssrFor(entry), slots: true }, { hydrates: true, gate: gate.promise })
        expect(host.element().hidden).toBe(false)
        expect(host.element().textContent).toBe('from the server')
        expect(host.container.querySelector('i')).toBeNull()
        await vi.waitFor(() => expect(host.contexts).toHaveLength(1))
        expect(host.contexts[0]!.hydrateId).toBe('a1')
        expect(host.contexts[0]!.props).toEqual({ n: 1 })
        expect(host.targets[0]!.dataset.mfecpRoot).toBe('a1')
        gate.resolve()
        await new Promise((resolve) => setTimeout(resolve, 20))
        expect(host.update).not.toHaveBeenCalled()
        await host.set({ all: { n: 2 }, ssr: ssrFor(entry), slots: true })
        await vi.waitFor(() => expect(host.update).toHaveBeenCalledExactlyOnceWith({ n: 2 }))
        expect(host.element().textContent).toBe('from the server')
      })

      it('starts from nothing after an error', async () => {
        const entry = `https://remote.test/${count + 1}/card.js`
        const host = await setup({ all: { n: 1 }, ssr: ssrFor(entry), slots: true }, { hydrates: true, failure: new Error('broken') })
        const button = await vi.waitFor(() => {
          const found = host.container.querySelector('button')
          expect(found).not.toBeNull()
          return found!
        })
        const gate = Promise.withResolvers<void>()
        Object.assign(host.state, { failure: undefined, gate: gate.promise })
        button.click()
        await vi.waitFor(() => expect(host.contexts).toHaveLength(2))
        expect(host.element().hidden).toBe(true)
        expect(host.container.querySelector('i')?.textContent).toBe('loading')
        gate.resolve()
        await host.ready()
        expect(host.contexts[1]!.hydrateId).toBeUndefined()
        expect(host.element().textContent).toBe('{"n":1}')
      })
    })
  })
}
