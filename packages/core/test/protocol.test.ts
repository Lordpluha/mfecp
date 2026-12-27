import { afterEach, expect, it, vi } from 'vitest'

// A future release that speaks 0.2 and still understands 0.1.
vi.mock('../src/contract.js', () => ({ PROTOCOL_VERSION: '0.2', SUPPORTED_PROTOCOLS: ['0.2', '0.1'] }))
const { loadRemoteComponent } = await import('../src/loader.js')
const { createRenderHandler, renderRemoteComponent } = await import('../src/server.js')

afterEach(() => vi.unstubAllGlobals())

const meta = { name: 'A', events: [] }
let id = 0
/** Answers like a remote that uses `protocol`, and records the render requests. */
function remote(protocol: string) {
  const requests: unknown[] = []
  const components = { A: { entry: './a.js', css: [], render: '/api/A' } }
  vi.stubGlobal('fetch', async (_url: string, init?: RequestInit) => {
    if (init?.method !== 'POST') return Response.json({ protocol, name: 'r', version: '1', components })
    requests.push(JSON.parse(init.body as string))
    return Response.json({ html: '<b></b>' })
  })
  return { reference: { manifest: `https://p${++id}.example/manifest.json`, name: 'A' }, requests }
}

it.each(['0.2', '0.1'])('a host loads and renders a remote that uses %s', async (protocol) => {
  const { reference, requests } = remote(protocol)
  const component = { protocol, meta, mount() {} }
  await expect(loadRemoteComponent(reference, { importModule: async () => ({ default: component }) })).resolves.toBe(component)
  expect(await renderRemoteComponent(reference, {})).toBeDefined()
  // The remote must not get a version that it does not know.
  expect(requests).toMatchObject([{ protocol }])
})

it('a host refuses other versions and names its own', async () => {
  await expect(loadRemoteComponent(remote('0.3').reference)).rejects.toMatchObject({
    code: 'PROTOCOL_UNSUPPORTED',
    message: expect.stringContaining('uses protocol 0.3, this host supports 0.2 and 0.1'),
  })
})

it.each([
  ['0.2', 200],
  ['0.1', 200],
  ['0.3', 400],
])('a render endpoint answers a host that uses %s with %s', async (protocol, status) => {
  const handler = createRenderHandler({ A: { protocol, meta, render: async () => '<b></b>' } })
  const body = JSON.stringify({ protocol, id: 'x', props: {} })
  const response = await handler(new Request('https://r.example/A', { method: 'POST', body }))
  expect(response.status).toBe(status)
  if (status === 400) expect((await response.json()).error).toBe('This remote uses protocol 0.2 and 0.1')
})
