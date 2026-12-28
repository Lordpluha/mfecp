// @vitest-environment happy-dom
import { type HostInput, testHost } from '@poc/testing'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { createRemoteComponent, observeRemotes, preloadRemoteComponent } from '../src/host.js'

const slots = {
  fallback: <i>loading</i>,
  errorFallback: (error: { code: string }, retry: () => void) => <button onClick={retry}>{error.code}</button>,
}
const settle = () => new Promise((resolve) => setTimeout(resolve, 10))

testHost({
  async render(container, reference, options, input) {
    const Remote = createRemoteComponent(reference, options) as React.ComponentType<object>
    const root = createRoot(container)
    const set = async ({ all, ssr, slots: withSlots }: HostInput) => {
      root.render(<Remote {...{ ...all, ssr, ...(withSlots && slots) }} />)
      await settle()
    }
    await set(input)
    return {
      set,
      async unmount() {
        root.unmount()
        await settle()
      },
    }
  },
}, { observeRemotes, preloadRemoteComponent })

describe('React host', () => {
  const reference = { manifest: 'https://remote.test/react/manifest.json', name: 'Card' }

  it('has a name for the developer tools', () => {
    expect(createRemoteComponent(reference)).toHaveProperty('displayName', 'Remote(Card)')
  })

  it('accepts an element as `errorFallback`', async () => {
    vi.stubGlobal('fetch', async () => new Response('', { status: 500 }))
    const Remote = createRemoteComponent(reference)
    const container = document.createElement('div')
    const root = createRoot(container)
    root.render(<Remote errorFallback={<b>failed</b>} />)
    await vi.waitFor(() => expect(container.querySelector('b')?.textContent).toBe('failed'))
    root.unmount()
  })

  it('survives the double mount of Strict Mode', async () => {
    const manifest = { protocol: '0.1', name: 'r', version: '1', components: { Card: { entry: './card.js', css: [] } } }
    vi.stubGlobal('fetch', async () => Response.json(manifest))
    const unmount = vi.fn()
    const mount = vi.fn(async (target: HTMLElement) => {
      target.textContent = 'mounted'
      return { update() {}, unmount }
    })
    const importModule = async () => ({ default: { protocol: '0.1', meta: { name: 'Card', events: [] }, mount } })
    const Remote = createRemoteComponent({ ...reference, manifest: 'https://remote.test/strict/manifest.json' }, { importModule })
    const container = document.createElement('div')
    const root = createRoot(container)
    root.render(<StrictMode><Remote /></StrictMode>)
    await vi.waitFor(() => expect(container.textContent).toBe('mounted'))
    expect(container.querySelector('[data-mfecp]')!.children).toHaveLength(1)
    expect(mount.mock.calls.length - unmount.mock.calls.length).toBe(1)
    root.unmount()
  })

  it('renders the fallback or the given HTML on a server', () => {
    const Remote = createRemoteComponent(reference)
    expect(renderToString(<Remote fallback="loading" />)).toBe('loading<div data-mfecp="Card" hidden=""></div>')
    const ssr = { id: 'a', entry: 'e', markup: '<b>x</b>', props: {} }
    expect(renderToString(<Remote fallback="loading" ssr={ssr} />)).toBe('<div data-mfecp="Card"><b>x</b></div>')
  })
})
