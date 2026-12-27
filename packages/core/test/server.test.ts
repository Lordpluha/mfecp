import { afterEach, expect, it, vi } from 'vitest'
import { type Manifest, PROTOCOL_VERSION, type ServerComponent } from '../src/index.js'
import { createRenderHandler, renderRemoteComponent } from '../src/server.js'

interface C {
  props: { text: string; hint?: string }
  events: object
}

const card: ServerComponent<C> = {
  protocol: PROTOCOL_VERSION,
  meta: { name: 'Card', events: [], hydrates: true },
  render: async ({ text }, { id }) => {
    if (text === 'crash') throw new Error('secret detail')
    return `<b id="${id}">${text}</b>`
  },
}
const handler = createRenderHandler({ Card: card as unknown as ServerComponent })
const post = (path: string, body: unknown) =>
  handler(new Request(`https://r.example${path}`, { method: 'POST', body: JSON.stringify(body) }))
const valid = { protocol: PROTOCOL_VERSION, id: 'x', props: { text: 'hi' } }

let host = 0
/** A remote whose render endpoint is `respond`. Each has an origin of its own, as manifests are cached. */
function remote(respond: (request: Request, signal?: AbortSignal | null) => Promise<Response>, component: Partial<Manifest['components'][string]> = {}) {
  const manifest = `https://r${++host}.example/mfecp/manifest.json`
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (url !== manifest) return respond(new Request(url, { method: init?.method, body: init?.body }), init?.signal)
    const item = { entry: './a.js', css: ['./a.css'], render: '/api/Card', ...component }
    return Response.json({ protocol: PROTOCOL_VERSION, name: 'r', version: '1', components: { Card: item } })
  })
  vi.stubGlobal('fetch', fetchMock)
  return { reference: { manifest, name: 'Card' }, fetchMock }
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('renders through the endpoint, with stylesheets and the props after JSON', async () => {
  const { reference, fetchMock } = remote(handler)
  const result = await renderRemoteComponent<C>(reference, { text: 'hi', hint: undefined })
  expect(result?.props).toEqual({ text: 'hi' })
  expect(Object.hasOwn(result!.props, 'hint')).toBe(false)
  expect(result?.markup).toBe(
    `<link rel="stylesheet" href="https://r${host}.example/mfecp/a.css"><div data-mfecp-root="${result?.id}"><b id="${result?.id}">hi</b></div>`,
  )
  expect(fetchMock.mock.calls[1]![1]).toMatchObject({ redirect: 'error' })
})

it.each([
  ['a failing component', handler, {}, { text: 'crash' }, 'RENDER_FAILED'],
  ['a response without HTML', async () => Response.json({}), {}, { text: 'hi' }, 'RENDER_FAILED'],
  ['an endpoint on another origin', handler, { render: 'https://evil.example/Card' }, { text: 'hi' }, 'ORIGIN_REFUSED'],
] as const)('reports %s and leaves rendering to the browser', async (_name, respond, component, props, code) => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const onError = vi.fn()
  const { reference } = remote(respond, component)
  expect(await renderRemoteComponent<C>(reference, props, { onError })).toBeUndefined()
  expect(onError.mock.calls[0]![0]).toMatchObject({ code })
})

it('is silent when the remote does not render on the server', async () => {
  const onError = vi.fn()
  const { reference } = remote(handler, { render: undefined })
  expect(await renderRemoteComponent<C>(reference, { text: 'hi' }, { onError })).toBeUndefined()
  expect(onError).not.toHaveBeenCalled()
})

it('gives up on a slow endpoint', async () => {
  const onError = vi.fn()
  const { reference } = remote(
    (_request, signal) =>
      new Promise((_, reject) => signal?.addEventListener('abort', () => reject(signal.reason))),
  )
  expect(await renderRemoteComponent<C>(reference, { text: 'hi' }, { timeoutMs: 20, onError })).toBeUndefined()
  expect(onError).toHaveBeenCalledOnce()
})

it('answers bad requests without details', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  expect((await handler(new Request('https://r.example/api/Card'))).status).toBe(405)
  expect((await post('/api/constructor', valid)).status).toBe(404)
  expect((await post('/api/%E0', valid)).status).toBe(404)
  expect((await post('/api/Card', { ...valid, props: [] })).status).toBe(400)
  expect((await post('/api/Card', { ...valid, id: '"><script>' })).status).toBe(400)
  expect((await post('/api/Card', { ...valid, protocol: '9' })).status).toBe(400)
  const failed = await post('/api/Card', { ...valid, props: { text: 'crash' } })
  expect(failed.status).toBe(500)
  expect(await failed.text()).not.toContain('secret')
})
