import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build, createServer, type InlineConfig, type PluginOption } from 'vite'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mfecp, mfecpBuild, mfecpDev, type MfecpOptions } from '../src/index.js'

const root = fileURLToPath(new URL('./fixture', import.meta.url))
const base: MfecpOptions = { name: 'app', version: '1.2.3', exposes: { Card: './src/Card.ts' }, types: false }
const rendering = { ...base, server: '/api/mfecp', origin: 'https://app.test' }

const cleanups: Array<() => Promise<unknown>> = []
afterEach(async () => {
  for (const cleanup of cleanups.splice(0)) await cleanup()
})

async function run(plugins: PluginOption, config: InlineConfig = {}) {
  // Below the package, so that what stays external is found.
  const outDir = await mkdtemp(join(root, '../.out-'))
  cleanups.push(() => rm(outDir, { recursive: true, force: true }))
  await build({ root, configFile: false, logLevel: 'silent', plugins: [plugins], ...config, build: { emptyOutDir: true, minify: false, ...config.build, outDir } })
  const files = (await readdir(outDir, { recursive: true })).sort()
  const read = (file: string) => readFile(join(outDir, file), 'utf8')
  const folder = files.includes('mfecp/manifest.json') ? 'mfecp/' : ''
  const manifest = files.includes(`${folder}manifest.json`) ? JSON.parse(await read(`${folder}manifest.json`)) : undefined
  return { outDir, files, read, manifest, folder }
}
type Output = Awaited<ReturnType<typeof run>>

/** The file that a URL of the manifest points to. */
const fileOf = (output: Output, url: string) => join(output.folder, url)

/** The code of the component, which may be in a chunk that the entry exports again. */
async function codeOf(output: Output) {
  const scripts = await Promise.all(output.files.filter((file) => file.endsWith('.js')).map(output.read))
  return scripts.find((code) => code.includes('function publicUrl'))!
}

const post = (props: object) => ({ method: 'POST', body: JSON.stringify({ protocol: '0.1', id: 'a', props }) })

describe('mfecp build', () => {
  it('adds the components and a manifest to the app', async () => {
    const output = await run(mfecp(base))
    expect(output.files).toContain('index.html')
    expect(output.manifest).toMatchObject({ protocol: '0.1', name: 'app', version: '1.2.3' })
    const { Card } = output.manifest.components
    expect(Object.keys(output.manifest.components)).toEqual(['Card'])
    expect(Card.entry).toMatch(/^\.\.\/assets\/Card-[\w-]+\.js$/)
    expect(Card).not.toHaveProperty('render')
    expect(Card).not.toHaveProperty('types')
    expect(Card).not.toHaveProperty('contract')
    const module = await import(pathToFileURL(join(output.outDir, fileOf(output, Card.entry))).href)
    expect(module.default.meta.name).toBe('Card')
  })

  it('lists the stylesheets of the entry and of what it imports, once each', async () => {
    const output = await run(mfecp({ ...base, exposes: { Card: './src/Card.ts', Plain: './src/Plain.js' } }))
    const { Card, Plain } = output.manifest.components
    const css = async ({ css }: { css: string[] }) => (await Promise.all(css.map((url) => output.read(fileOf(output, url))))).join()
    expect(new Set(Card.css).size).toBe(Card.css.length)
    expect(await css(Card)).toMatch(/\.card/)
    expect(await css(Card)).toMatch(/\.shared/)
    expect(await css(Plain)).toMatch(/\.shared/)
    expect(await css(Plain)).not.toMatch(/\.card/)
  })

  it('finds images and lazy chunks next to the module, not on the page of the host', async () => {
    const output = await run(mfecp(base))
    const code = await codeOf(output)
    expect(code).toMatch(/new URL\("star-[\w-]+\.svg", import\.meta\.url\)/)
    expect(code).not.toMatch(/["'`]\/assets/)
  })

  it('works below a path and with a relative base', async () => {
    for (const publicBase of ['/shop/', './', '']) {
      const output = await run(mfecp(base), { base: publicBase })
      expect(output.manifest.components.Card.entry).toMatch(/^\.\.\/assets\/Card-/)
      const url = `https://app.test/shop/assets/${output.manifest.components.Card.entry.split('/').pop()}`
      expect(await publicFlag(output, url, 'https://host.test')).toBe('https://app.test/shop/flag.svg')
      expect(await publicFlag(output, url, 'https://app.test')).toBe('/shop/flag.svg')
    }
  })

  it('publishes types and contract numbers', async () => {
    const output = await run(mfecp({ ...base, types: undefined, exposes: { Card: { entry: './src/Card.ts', contract: 2 }, Plain: './src/Plain.js' } }))
    const { Card, Plain } = output.manifest.components
    expect(Card).toMatchObject({ contract: 2, types: './Card.d.ts' })
    expect(await output.read('mfecp/Card.d.ts')).toMatch(/text: string/)
    expect(Plain).not.toHaveProperty('types')
  })

  it('warns about a component whose types cannot be described', async () => {
    const warnings: string[] = []
    const output = await run(mfecp({ ...base, types: true, exposes: { Untyped: './src/Untyped.ts' } }), {
      logLevel: 'warn',
      customLogger: { ...silent(), warn: (message: string) => void warnings.push(message), warnOnce: (message: string) => void warnings.push(message) },
    })
    expect(output.manifest.components.Untyped).not.toHaveProperty('types')
    expect(warnings.join()).toContain('mfecp: no types for Untyped')
  })

  it('keeps the pages and settings of the app', async () => {
    const input = { shop: join(root, 'index.html') }
    const output = await run(mfecp(base), { build: { rolldownOptions: { input } } })
    expect(output.files).toContain('index.html')
    expect(output.manifest.components).toHaveProperty('Card')
    await expect(run(mfecp(base), { build: { rolldownOptions: { input: [input.shop] } } })).rejects.toThrow('use an object')
    await expect(run(mfecp(base), { build: { rolldownOptions: { input: { Card: input.shop } } } })).rejects.toThrow('"Card" is both')
  })

  it('leaves the URLs to `renderBuiltUrl` of the app where that has an answer', async () => {
    const output = await run(mfecp(base), {
      experimental: { renderBuiltUrl: (file) => (file.endsWith('.svg') ? `https://cdn.test/${file}` : undefined) },
    })
    expect(await codeOf(output)).toContain('https://cdn.test/assets/star')
  })
})

/** Runs `publicUrl` of a built module as if it were at `url`, in a page of `origin`. */
async function publicFlag(output: Output, url: string, origin: string) {
  const code = await codeOf(output)
  const source = /(?:const|let|var) base = [\s\S]*?function publicUrl\(path\) \{[\s\S]*?\n\}/.exec(code)?.[0]
  if (!source) throw new Error('publicUrl is not in the module')
  const run = new Function('meta', 'location', `${source.replaceAll('import.meta', 'meta')}\nreturn publicUrl('/flag.svg')`)
  return run({ url }, { origin })
}

const silent = () => ({ info() {}, warn() {}, warnOnce() {}, error() {}, clearScreen() {}, hasErrorLogged: () => false, hasWarned: false })

describe('the framework', () => {
  const frameworkOf = (output: Output) => output.files.filter((file) => /framework-[\w-]+\.js$/.test(file))
  type Splitting = NonNullable<NonNullable<InlineConfig['build']>['rolldownOptions']>['output']
  const withOutput = (output: Splitting): InlineConfig => ({ build: { rolldownOptions: { output } } })

  it.each([['mfecp', mfecp], ['mfecpBuild', mfecpBuild]])('gets a file of its own from %s', async (_name, plugin) => {
    const output = await run(plugin(base))
    const [file] = frameworkOf(output)
    expect(await output.read(file!)).toContain('__CLIENT_INTERNALS_DO_NOT_USE')
    expect(await codeOf(output)).not.toContain('__CLIENT_INTERNALS_DO_NOT_USE')
  })

  it.each<[string, Splitting]>([
    ['codeSplitting', { codeSplitting: { groups: [] } }],
    ['manualChunks', { manualChunks: () => null }],
    ['advancedChunks', { advancedChunks: { groups: [] } }],
    ['several outputs', [{ entryFileNames: 'assets/[name]-[hash].js' }]],
  ])('stays where the app puts it with %s', async (_name, splitting) => {
    expect(frameworkOf(await run(mfecp(base), withOutput(splitting)))).toEqual([])
  })
})

describe('server rendering', () => {
  it('needs the origin in builds', async () => {
    await expect(run(mfecp({ ...rendering, origin: undefined }))).rejects.toThrow('`server` needs `origin`')
  })

  it('names the endpoint in the manifest and turns hydration on', async () => {
    const output = await run(mfecp({ ...rendering, exposes: { 'My Card': './src/Card.ts' } }))
    expect(output.manifest.components['My Card'].render).toBe('/api/mfecp/My%20Card')
  })

  it('builds a handler that answers with absolute URLs', async () => {
    const output = await run(mfecp(rendering), { base: '/shop/', build: { ssr: 'virtual:mfecp-server' } })
    expect(output.manifest).toBeUndefined()
    const [file] = output.files.filter((name) => name.endsWith('.js') && name.includes('server'))
    const { handler, default: same } = await import(pathToFileURL(join(output.outDir, file!)).href)
    expect(same).toBe(handler)
    const response = await handler(new Request('https://app.test/api/mfecp/Card', post({ text: 'hi' })))
    expect(JSON.parse((await response.json()).html)).toMatchObject({
      text: 'hi',
      star: expect.stringMatching(/^https:\/\/app\.test\/shop\/assets\/star-[\w-]+\.svg$/),
      flag: 'https://app.test/shop/flag.svg',
    })
  })

  it('answers for every component, also with a relative base and an own `renderBuiltUrl`', async () => {
    const render = async (output: Output, name: string) => {
      const file = output.files.find((name) => name.endsWith('.js') && name.includes('server'))
      const { handler } = await import(pathToFileURL(join(output.outDir, file!)).href)
      return (await (await handler(new Request(`https://app.test/api/mfecp/${name}`, post({ text: 'hi' })))).json()).html
    }
    const ssr = { build: { ssr: 'virtual:mfecp-server' } }
    const relative = await run(mfecp({ ...rendering, exposes: { Card: './src/Card.ts', Plain: './src/Plain.js' } }), { base: './', ...ssr })
    expect(JSON.parse(await render(relative, 'Card')).flag).toBe('https://app.test/flag.svg')
    expect(await render(relative, 'Plain')).toBe('shared')
    const own = await run(mfecp(rendering), { ...ssr, experimental: { renderBuiltUrl: (file) => `https://cdn.test/${file}` } })
    expect(JSON.parse(await render(own, 'Card')).star).toMatch(/^https:\/\/cdn\.test\//)
  })

  it('gives the remote on its own pages the same URLs as on the server', async () => {
    const output = await run(mfecp(rendering))
    expect(await publicFlag(output, 'https://app.test/assets/a.js', 'https://app.test')).toBe('https://app.test/flag.svg')
    const plain = await run(mfecp(base))
    expect(await codeOf(plain)).toContain('hydrate: false')
    expect(await codeOf(output)).toContain('hydrate: true')
  })
})

describe('mfecpBuild', () => {
  it('builds only the components, for any folder', async () => {
    const output = await run(mfecpBuild({ ...base, base: '/shop/' }))
    expect(output.files).not.toContain('index.html')
    expect(output.files).not.toContain('flag.svg')
    expect(output.manifest.components.Card.entry).toMatch(/^\.\/assets\/Card-/)
    expect(await publicFlag(output, 'https://app.test/shop/mfecp/assets/a.js', 'https://host.test')).toBe('https://app.test/shop/flag.svg')
  })

  it('gives each component only its own stylesheets, and types', async () => {
    const { manifest, files } = await run(mfecpBuild({ ...base, types: true, exposes: { Card: './src/Card.ts', Plain: './src/Plain.js' } }))
    expect(manifest.components.Card.types).toBe('./Card.d.ts')
    expect(files).toContain('Card.d.ts')
    expect(manifest.components.Plain.css).toHaveLength(1)
    expect(manifest.components.Card.css.length).toBeGreaterThan(1)
  })

  it('builds the handler as one file with the file names of the browser build', async () => {
    const options = { ...rendering, base: '/shop' }
    const browser = await run(mfecpBuild(options))
    const server = await run(mfecpBuild(options), { build: { ssr: 'virtual:mfecp-server' } })
    expect(server.files).toContain('server.js')
    expect(server.files).not.toContain('flag.svg')
    expect(server.manifest).toBeUndefined()
    // Without a dependency that the app's own bundler would have to find.
    expect(await server.read('server.js')).not.toMatch(/from ["'](?!node:|\.)/)
    const { handler } = await import(pathToFileURL(join(server.outDir, 'server.js')).href)
    const response = await handler(new Request('https://app.test/api/mfecp/Card', post({ text: 'hi' })))
    const { star, flag } = JSON.parse((await response.json()).html)
    expect(flag).toBe('https://app.test/shop/flag.svg')
    const image = browser.files.find((file) => file.endsWith('.svg'))
    expect(star).toBe(`https://app.test/shop/mfecp/${image}`)
  })

  it('stays out of development', async () => {
    const names = mfecpBuild(base).map((plugin) => [plugin.name, typeof plugin.apply === 'function' && plugin.apply({}, { command: 'serve', mode: 'development' })])
    expect(Object.fromEntries(names)).toMatchObject({ 'mfecp:build': false, 'mfecp:server-build': false })
  })
})

it('has names that other plugins and error messages can refer to', () => {
  const names = [mfecp(base), mfecpBuild(base), mfecpDev(base)].map((plugins) => plugins.map((plugin) => plugin.name))
  expect(names).toEqual([
    ['mfecp:shared', 'mfecp:dev', 'mfecp:dev-server', 'mfecp:app-build'],
    ['mfecp:server-build', 'mfecp:shared', 'mfecp:build'],
    ['mfecp:shared', 'mfecp:dev'],
  ])
})

describe('development', () => {
  async function serve(plugins: PluginOption, config: InlineConfig = {}) {
    const warn = vi.fn()
    const cacheDir = await mkdtemp(join(tmpdir(), 'mfecp-vite-'))
    const server = await createServer({ root, cacheDir, configFile: false, plugins: [plugins], customLogger: { ...silent(), warn }, ...config, server: { port: 0, ...config.server } })
    cleanups.push(() => server.close(), () => rm(cacheDir, { recursive: true, force: true }))
    await server.listen()
    const { port } = server.httpServer!.address() as { port: number }
    const url = `http://localhost:${port}`
    const get = (path: string, init?: RequestInit) => fetch(url + path, init)
    return { server, url, get, warn }
  }

  it('serves a manifest that points at the sources', async () => {
    const { get, url, server } = await serve(mfecpDev({ ...rendering, exposes: { Card: { entry: './src/Card.ts', contract: 3 }, Plain: './src/Plain.js' }, types: true }))
    const response = await get('/mfecp/manifest.json')
    expect(response.headers.get('content-type')).toBe('application/json')
    expect(response.headers.get('access-control-allow-origin')).toBe('*')
    const manifest = await response.json()
    expect(manifest).toMatchObject({ protocol: '0.1', name: 'app', version: '1.2.3' })
    expect(manifest.components.Card).toMatchObject({ contract: 3, css: [], types: './Card.d.ts', render: '/api/mfecp/Card' })
    expect(manifest.components.Plain).not.toHaveProperty('types')
    const entry = await (await get(manifest.components.Card.entry)).text()
    expect(entry).toContain('/src/Card.ts')
    expect(entry).not.toContain('react-refresh')
    // Images would otherwise be requested from the host.
    expect(server.config.server.origin).toBe(url)
    expect(await (await get('/mfecp/Card.d.ts')).text()).toMatch(/text: string/)
  })

  it('reports types that cannot be described', async () => {
    const { get, warn } = await serve(mfecpDev({ ...base, types: true, exposes: { Untyped: './src/Untyped.ts' } }))
    const response = await get('/mfecp/Untyped.d.ts')
    expect(response.status).toBe(500)
    expect((await response.text()).length).toBeGreaterThan(0)
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('mfecp: no types for Untyped'))
  })

  it('leaves an origin of the user alone, and does not guess one if other machines may connect', async () => {
    const own = await serve(mfecpDev(base), { server: { origin: 'https://proxy.test' } })
    expect(own.server.config.server.origin).toBe('https://proxy.test')
    const open = await serve(mfecpDev(base), { server: { host: '127.0.0.1' } })
    expect(open.server.config.server.origin).toBeFalsy()
  })

  it('answers hosts on localhost and those that are listed', async () => {
    const { get } = await serve(mfecpDev({ ...base, hosts: ['https://shop.test'] }))
    const allowed = async (origin: string) => (await get('/src/Plain.js', { headers: { origin } })).headers.get('access-control-allow-origin')
    expect(await allowed('http://localhost:9')).toBe('http://localhost:9')
    expect(await allowed('https://shop.test')).toBe('https://shop.test')
    expect(await allowed('https://other.test')).toBeNull()
    const own = await serve(mfecpDev(base), { server: { cors: { origin: 'https://own.test' } } })
    expect(own.server.config.server.cors).toEqual({ origin: 'https://own.test' })
  })

  it('lets Vite find the dependencies of the components at the start', async () => {
    const { server } = await serve(mfecpDev(base))
    expect(server.config.optimizeDeps.entries).toEqual(['index.html', 'src/Card.ts'])
    const own = await serve(mfecpDev(base), { optimizeDeps: { entries: ['src/main.js'] } })
    expect(own.server.config.optimizeDeps.entries).toEqual(['src/main.js', 'src/Card.ts'])
  })

  it('prepares React Refresh, because the host page has not', async () => {
    const { get } = await serve([{ name: 'vite:react-refresh' }, mfecpDev(base)])
    const { components } = await (await get('/mfecp/manifest.json')).json()
    expect(await (await get(components.Card.entry)).text()).toMatch(/import .*mfecp\/react-refresh/)
    const { server } = await serve(mfecpDev(base))
    const code = await server.pluginContainer.load('\0virtual:mfecp/react-refresh')
    expect(code).toMatchObject(expect.anything())
    expect(typeof code === 'string' ? code : (code as { code: string }).code).toContain('injectIntoGlobalHook(window)')
    expect(await server.pluginContainer.load('\0virtual:mfecp/Unknown')).toBeNull()
  })

  it('renders on the server, with the URLs of this server', async () => {
    const { get, url } = await serve(mfecp({ ...rendering, origin: undefined }))
    const response = await get('/api/mfecp/Card', post({ text: 'hi' }))
    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toContain('application/json')
    const html = JSON.parse((await response.json()).html)
    expect(html).toMatchObject({ text: 'hi', flag: `${url}/flag.svg` })
    expect((await get('/api/mfecp/Card')).status).toBe(405)
  })

  it('has no endpoint without `server`, and reports a component that does not compile', async () => {
    const without = await serve(mfecp(base))
    expect((await without.get('/api/mfecp/Card', post({}))).status).toBe(404)
    const broken = await serve(mfecp({ ...rendering, exposes: { Gone: './src/Gone.js' } }))
    expect((await broken.get('/api/mfecp/Gone', post({}))).status).toBe(500)
  })
})
