// @vitest-environment happy-dom
import { type HostInput, testHost } from '@poc/testing'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { type Component, createApp, createSSRApp, h, nextTick, shallowRef } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { createRemoteComponent, observeRemotes, preloadRemoteComponent } from '../src/host.js'

const slots = {
  fallback: () => [h('i', 'loading')],
  errorFallback: ({ error, retry }: { error: { code: string }; retry: () => void }) => [h('button', { onClick: retry }, error.code)],
}

testHost({
  async render(container, reference, options, input) {
    const Remote = createRemoteComponent(reference, options) as Component
    const current = shallowRef(input)
    const app = createApp({
      render: () => h(Remote, { ...current.value.all, ssr: current.value.ssr }, current.value.slots ? slots : {}),
    })
    app.mount(container)
    return {
      set(next: HostInput) {
        current.value = next
        return nextTick()
      },
      unmount: () => app.unmount(),
    }
  },
}, { observeRemotes, preloadRemoteComponent })

describe('Vue host', () => {
  afterEach(() => vi.unstubAllGlobals())

  let count = 0
  async function render(attrs: Record<string, unknown>) {
    const manifest = { protocol: '0.1', name: 'r', version: '1', components: { Card: { entry: './card.js', css: [] } } }
    vi.stubGlobal('fetch', async () => Response.json(manifest))
    const mount = vi.fn(async (_target: HTMLElement, _context: { props: object; emit: (event: string, payload: unknown) => void }) => ({ update() {}, unmount() {} }))
    const importModule = async () => ({ default: { protocol: '0.1', meta: { name: 'Card', events: [] }, mount } })
    const Remote = createRemoteComponent({ manifest: `https://vue.test/${++count}/manifest.json`, name: 'Card' }, { importModule }) as Component
    const container = document.createElement('div')
    createApp({ render: () => h(Remote, attrs) }).mount(container)
    const element = container.querySelector<HTMLElement>('[data-mfecp]')!
    await vi.waitFor(() => expect(element.hidden).toBe(false))
    return { element, context: mount.mock.calls[0]![1], Remote }
  }

  it('puts class and style on its own element and sends the other attributes', async () => {
    const { element, context, Remote } = await render({ class: 'wide', style: 'color: red', 'product-id': 7 })
    expect(element.className).toBe('wide')
    expect(element.style.color).toBe('red')
    expect(context.props).toEqual({ productId: 7 })
    expect(Remote).toHaveProperty('name', 'RemoteCard')
  })

  it('calls every listener of one event, and keeps other arrays as they are', async () => {
    const first = vi.fn()
    const second = vi.fn()
    const items = [() => {}]
    const { context } = await render({ onPing: [first, second], items, onList: [1, first], jsonData: items })
    context.emit('ping', 3)
    expect(first).toHaveBeenCalledExactlyOnceWith(3)
    expect(second).toHaveBeenCalledExactlyOnceWith(3)
    expect(context.props).toEqual({ items, onList: [1, first], jsonData: items })
  })

  it('renders the fallback or the given HTML on a server', async () => {
    const Remote = createRemoteComponent({ manifest: 'https://vue.test/manifest.json', name: 'Card' }) as Component
    const html = (attrs: object) => renderToString(createSSRApp({ render: () => h(Remote, attrs, slots) }))
    expect(await html({})).toMatch(/<i>loading<\/i>.*<div [^>]*data-mfecp="Card" hidden><\/div>/)
    const ssr = { id: 'a', entry: 'e', markup: '<b>x</b>', props: {} }
    const rendered = await html({ ssr })
    expect(rendered).toMatch(/<div [^>]*data-mfecp="Card"><b>x<\/b><\/div>/)
    expect(rendered).not.toContain('loading')
  })
})
