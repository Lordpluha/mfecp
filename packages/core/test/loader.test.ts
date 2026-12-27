import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadRemoteComponent, PROTOCOL_VERSION } from '../src/index.js'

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
afterEach(() => vi.unstubAllGlobals())

describe('loadRemoteComponent', () => {
  it('resolves the entry against the manifest URL', async () => {
    const { result, importModule, manifest } = load(valid)
    await expect(result).resolves.toBe(module.default)
    expect(importModule).toHaveBeenCalledWith(new URL('./a.js', manifest).href)
  })

  it.each([
    ['PROTOCOL_UNSUPPORTED', { ...valid, protocol: '9.0' }, 'A'],
    ['MANIFEST_INVALID', { ...valid, components: { A: {} } }, 'A'],
    ['MANIFEST_INVALID', null, 'A'],
    ['COMPONENT_UNKNOWN', valid, 'toString'],
    ['ORIGIN_REFUSED', { ...valid, components: { A: { entry: 'https://evil.example/a.js', css: [] } } }, 'A'],
  ])('rejects with %s', async (code, body, name) => {
    const { result, importModule } = load(body, name)
    await expect(result).rejects.toMatchObject({ code })
    expect(importModule).not.toHaveBeenCalled()
  })

  it.each([[{}], [{ default: { protocol: PROTOCOL_VERSION } }]])('rejects an entry without the contract', async (bad) => {
    await expect(load(valid, 'A', vi.fn(async () => bad)).result).rejects.toMatchObject({ code: 'ENTRY_INVALID' })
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
