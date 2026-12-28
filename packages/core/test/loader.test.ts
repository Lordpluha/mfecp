import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadManifest, loadRemoteComponent, MfecpError, preloadRemoteComponent, PROTOCOL_VERSION } from '../src/index.js'

const valid = {
  protocol: PROTOCOL_VERSION,
  name: 'r',
  version: '1',
  components: { A: { entry: './a.js', css: [] as string[] } },
}
const module = { default: { protocol: PROTOCOL_VERSION, meta: { name: 'A', events: [] }, mount: () => {} } }

let id = 0
function load(body: unknown, name = 'A', importModule = vi.fn(async (_url: string): Promise<unknown> => module)) {
  const fetchMock = vi.fn(async () => Response.json(body))
  vi.stubGlobal('fetch', fetchMock)
  const manifest = `https://r${++id}.example/mfecp/manifest.json`
  return { result: loadRemoteComponent({ manifest, name }, { importModule }), importModule, manifest, fetchMock }
}
afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('loadRemoteComponent', () => {
  it('resolves the entry against the manifest URL', async () => {
    const { result, importModule, manifest } = load(valid)
    await expect(result).resolves.toBe(module.default)
    expect(importModule).toHaveBeenCalledWith(new URL('./a.js', manifest).href)
  })

  it('asks for the manifest without credentials', async () => {
    const { result, fetchMock, manifest } = load(valid)
    await result
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(manifest, {
      credentials: 'omit',
      signal: expect.any(AbortSignal),
    })
  })

  const component = (over: object) => ({ ...valid, components: { ...valid.components, B: { ...valid.components.A, ...over } } })

  // The message is all a developer sees in the console, so it has to name the culprit.
  it.each([
    ['PROTOCOL_UNSUPPORTED', 'uses protocol 9.0, this host supports 0.1', { ...valid, protocol: '9.0' }, 'A'],
    ['MANIFEST_INVALID', 'is not an object', null, 'A'],
    ['MANIFEST_INVALID', 'is not an object', [], 'A'],
    ['MANIFEST_INVALID', 'does not match the manifest schema', { ...valid, name: 1 }, 'A'],
    ['MANIFEST_INVALID', 'does not match', { ...valid, version: undefined }, 'A'],
    ['MANIFEST_INVALID', 'does not match', { ...valid, components: [] }, 'A'],
    ['MANIFEST_INVALID', 'does not match', { ...valid, components: { A: valid.components.A, B: null } }, 'A'],
    ['MANIFEST_INVALID', 'does not match', component({ entry: 1 }), 'A'],
    ['MANIFEST_INVALID', 'does not match', component({ css: 'a.css' }), 'A'],
    ['MANIFEST_INVALID', 'does not match', component({ css: ['a.css', 1] }), 'A'],
    ['MANIFEST_INVALID', 'does not match', component({ render: 1 }), 'A'],
    ['COMPONENT_UNKNOWN', 'r does not expose "toString"', valid, 'toString'],
    ['ORIGIN_REFUSED', 'https://evil.example/a.js is not on the origin of', component({ entry: 'https://evil.example/a.js' }), 'B'],
    ['ORIGIN_REFUSED', 'https://evil.example/a.css', component({ css: ['https://evil.example/a.css'] }), 'B'],
  ])('rejects with %s: %s', async (code, message, body, name) => {
    const { result, importModule } = load(body, name)
    await expect(result).rejects.toMatchObject({ code, message: expect.stringContaining(message) })
    expect(importModule).not.toHaveBeenCalled()
  })

  const exposed = { protocol: PROTOCOL_VERSION, meta: { name: 'A', events: [] }, mount() {} }
  it.each([
    ['ENTRY_INVALID', 'has no default export', {}],
    ['ENTRY_INVALID', 'does not implement the component contract', { default: { ...exposed, mount: undefined } }],
    ['ENTRY_INVALID', 'does not implement', { default: { ...exposed, meta: undefined } }],
    ['ENTRY_INVALID', 'does not implement', { default: { ...exposed, meta: { name: 'A' } } }],
    ['PROTOCOL_UNSUPPORTED', 'a.js uses protocol 9.0', { default: { ...exposed, protocol: '9.0' } }],
  ])('rejects a module with %s: %s', async (code, message, bad) => {
    const { result } = load(valid, 'A', vi.fn(async () => bad))
    await expect(result).rejects.toMatchObject({ code, message: expect.stringContaining(message) })
  })

  it('names the module that cannot be imported, and keeps the cause', async () => {
    const cause = new TypeError('Failed to fetch')
    const { result, manifest } = load(valid, 'A', vi.fn(() => Promise.reject(cause)))
    const error = await result.catch((reason: unknown) => reason)
    expect(error).toBeInstanceOf(MfecpError)
    expect(error).toMatchObject({ name: 'MfecpError', code: 'ENTRY_UNAVAILABLE', cause })
    // Outside of a page there is no origin, so no advice about CORS.
    expect((error as Error).message).toBe(`[ENTRY_UNAVAILABLE] cannot import ${new URL('./a.js', manifest).href}`)
  })

  it('does not trust the body of an HTTP error', async () => {
    vi.stubGlobal('fetch', async () => Response.json(valid, { status: 503 }))
    const manifest = 'https://http-error.example/manifest.json'
    await expect(loadManifest(manifest)).rejects.toMatchObject({
      code: 'MANIFEST_UNAVAILABLE',
      message: `[MANIFEST_UNAVAILABLE] cannot load ${manifest}`,
      cause: { message: 'HTTP 503' },
    })
  })

  it('keeps a manifest for ten seconds on a server', async () => {
    vi.useFakeTimers()
    const fetchMock = vi.fn(async () => Response.json(valid))
    vi.stubGlobal('fetch', fetchMock)
    const url = 'https://ttl.example/manifest.json'
    await Promise.all([loadManifest(url), loadManifest(url)])
    vi.advanceTimersByTime(9_999)
    await loadManifest(url)
    expect(fetchMock).toHaveBeenCalledOnce()
    vi.advanceTimersByTime(1)
    await loadManifest(url)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('fetches again after a failure', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(Response.json(valid))
    vi.stubGlobal('fetch', fetchMock)
    const ref = { manifest: 'https://retry.example/manifest.json', name: 'A' }
    const options = { importModule: async () => module }
    await expect(loadRemoteComponent(ref, options)).rejects.toMatchObject({ code: 'MANIFEST_UNAVAILABLE' })
    await expect(loadRemoteComponent(ref, options)).resolves.toBe(module.default)
  })
})

describe('contract number', () => {
  const offering = (contract?: unknown) => ({ ...valid, components: { A: { ...valid.components.A, contract } } })
  const loadFor = (contract: number | undefined, body: unknown) => {
    vi.stubGlobal('fetch', async () => Response.json(body))
    const manifest = `https://contract${++id}.example/manifest.json`
    return loadRemoteComponent({ manifest, name: 'A', contract }, { importModule: async () => module })
  }

  it.each([
    [undefined, 7],
    [1, undefined],
    [2, 2],
  ])('accepts a host written for %s and an offer of %s', async (wanted, offered) => {
    await expect(loadFor(wanted, offering(offered))).resolves.toBe(module.default)
  })

  it.each([
    [2, undefined, 'r offers contract 1 of "A", this host was written for 2'],
    [1, 2, 'r offers contract 2 of "A", this host was written for 1'],
  ])('refuses a host written for %s and an offer of %s', async (wanted, offered, message) => {
    await expect(loadFor(wanted, offering(offered))).rejects.toMatchObject({
      code: 'CONTRACT_MISMATCH',
      message: `[CONTRACT_MISMATCH] ${message}`,
    })
  })

  it('accepts a manifest that names a type file', async () => {
    const body = { ...valid, components: { A: { ...valid.components.A, types: './A.d.ts' } } }
    await expect(loadFor(undefined, body)).resolves.toBe(module.default)
  })

  it.each([{ contract: '2' }, { contract: 1.5 }, { types: 1 }])('refuses a manifest with %j', async (item) => {
    const body = { ...valid, components: { A: { ...valid.components.A, ...item } } }
    await expect(loadFor(undefined, body)).rejects.toMatchObject({ code: 'MANIFEST_INVALID' })
  })
})

it('preloads nothing on a server', async () => {
  const fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
  await preloadRemoteComponent({ manifest: 'https://server.example/manifest.json', name: 'A' })
  expect(fetchMock).not.toHaveBeenCalled()
})
