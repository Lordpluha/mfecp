import { afterEach, expect, it, vi } from 'vitest'
import { type Manifest, PROTOCOL_VERSION, type RemoteComponent, type ServerComponent } from '../src/index.js'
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
  expect(result?.entry).toBe(`https://r${host}.example/mfecp/a.js`)
  expect(result?.id).toMatch(/^mfecp-[0-9a-f]{8}$/)
  expect(fetchMock.mock.calls[1]![1]).toMatchObject({
    method: 'POST',
    redirect: 'error',
    headers: { 'content-type': 'application/json' },
  })
  // Next.js would make every page dynamic, and static rendering impossible.
  expect(fetchMock.mock.calls[1]![1]).not.toHaveProperty('cache')
})

it('sends extra headers to the remote, but keeps the content type', async () => {
  const { reference, fetchMock } = remote(handler)
  await renderRemoteComponent<C>(reference, { text: 'hi' }, { headers: { 'accept-language': 'uk', 'content-type': 'x' } })
  expect(fetchMock.mock.calls[1]![1]!.headers).toEqual({ 'accept-language': 'uk', 'content-type': 'application/json' })
})

it('leaves out links when there are no stylesheets', async () => {
  const { reference } = remote(handler, { css: [] })
  expect((await renderRemoteComponent<C>(reference, { text: 'hi' }))?.markup).toMatch(/^<div data-mfecp-root=/)
})

const answer = (body: unknown, status = 200) => async () => Response.json(body, { status })
it.each([
  ['a failing component', handler, {}, 'crash', 'RENDER_FAILED', '/api/Card'],
  ['an HTTP error with HTML', answer({ html: '<b>login</b>' }, 401), {}, 'hi', 'RENDER_FAILED', 'cannot render on'],
  ['a response without HTML', answer({}), {}, 'hi', 'RENDER_FAILED', 'returned no HTML'],
  ['an empty response', answer(null), {}, 'hi', 'RENDER_FAILED', 'returned no HTML'],
  ['another origin', handler, { render: 'https://evil.example/Card' }, 'hi', 'ORIGIN_REFUSED', 'evil.example'],
] as const)('reports %s and leaves rendering to the browser', async (_name, respond, component, text, code, message) => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const onError = vi.fn()
  const { reference } = remote(respond, component)
  expect(await renderRemoteComponent<C>(reference, { text }, { onError })).toBeUndefined()
  expect(onError).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ code, message: expect.stringContaining(message) }),
  )
})

it('rejects when onError throws, so that a static build can fail', async () => {
  const { reference } = remote(answer({}, 500))
  const onError = (error: Error) => {
    throw error
  }
  await expect(renderRemoteComponent<C>(reference, { text: 'hi' }, { onError })).rejects.toMatchObject({
    cause: { message: 'HTTP 500' },
  })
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

it('answers bad requests without details, and lets nobody cache them', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  const invalid = [400, 'Expected { protocol, id, props }']
  const cases: Array<[Promise<Response>, unknown[]]> = [
    [handler(new Request('https://r.example/api/Card')), [405, 'Use POST']],
    [post('/api/constructor', valid), [404, 'Unknown component']],
    [post('/api/%E0', valid), [404, 'Unknown component']],
    [handler(new Request('https://r.example/api/Card', { method: 'POST', body: '{' })), invalid],
    [post('/api/Card', null), invalid],
    [post('/api/Card', 'text'), invalid],
    [post('/api/Card', { ...valid, props: [] }), invalid],
    [post('/api/Card', { ...valid, props: null }), invalid],
    [post('/api/Card', { ...valid, props: 'text' }), invalid],
    [post('/api/Card', { ...valid, id: 7 }), invalid],
    [post('/api/Card', { ...valid, id: 'x"' }), invalid],
    [post('/api/Card', { ...valid, id: '"x' }), invalid],
    [post('/api/Card', { ...valid, id: 'x'.repeat(65) }), invalid],
    [post('/api/Card', { ...valid, protocol: '9' }), [400, 'This remote uses protocol 0.1']],
  ]
  for (const [pending, expected] of cases) {
    const response = await pending
    expect([response.status, (await response.json()).error]).toEqual(expected)
    expect(response.headers.get('cache-control')).toBe('no-store')
  }
  expect(log).not.toHaveBeenCalled()
})

it('logs a failing component, and tells the client nothing about it', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  const response = await post('/api/Card', { ...valid, props: { text: 'crash' } })
  expect(response.status).toBe(500)
  expect(await response.json()).toEqual({ error: 'Rendering failed' })
  expect(log).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ message: 'secret detail' }))
})

it('explains a component that was resolved to its browser build', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  const browser = { protocol: PROTOCOL_VERSION, meta: card.meta, mount: () => {} } as unknown as RemoteComponent
  const response = await createRenderHandler({ Card: browser })(
    new Request('https://r.example/Card', { method: 'POST', body: JSON.stringify(valid) }),
  )
  expect(response.status).toBe(500)
  expect(await response.json()).toEqual({ error: 'Rendering failed' })
  expect(log.mock.calls[0]![0].message).toContain('Card resolved to its browser build')
})
