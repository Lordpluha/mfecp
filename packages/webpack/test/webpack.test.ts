import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { rspack } from '@rspack/core'
import MiniCssExtractPlugin from 'mini-css-extract-plugin'
import webpack from 'webpack'
import { afterEach, describe, expect, it } from 'vitest'
import { MfecpPlugin, type MfecpPluginOptions } from '../src/index.js'

const context = fileURLToPath(new URL('./fixture', import.meta.url))
const base: MfecpPluginOptions = { name: 'app', version: '1.2.3', exposes: { Card: './src/Card.js' } }
const rendering = { ...base, server: '/api/mfecp', origin: 'https://app.test' }

const cleanups: Array<() => unknown> = []
afterEach(async () => {
  for (const cleanup of cleanups.splice(0)) await cleanup()
})

// Both bundlers accept these configurations; their types have nothing in common.
type Bundler = (config: object, done: (error: Error | null, stats: Stats) => void) => unknown
interface Stats {
  toJson(options: object): { errors: Array<{ message: string }>; warnings: Array<{ message: string }> }
}
const BUNDLERS = {
  webpack: { bundler: webpack as unknown as Bundler, css: MiniCssExtractPlugin, script: 'swc-loader' },
  rspack: { bundler: rspack as unknown as Bundler, css: rspack.CssExtractRspackPlugin, script: 'builtin:swc-loader' },
}

describe.each(Object.entries(BUNDLERS))('%s', (_name, { bundler, css, script }) => {
  async function run(options: MfecpPluginOptions, { output = {}, ...config }: { output?: object; [key: string]: unknown } = {}) {
    const path = await mkdtemp(join(context, '../.out-'))
    cleanups.push(() => rm(path, { recursive: true, force: true }))
    const stats = await new Promise<Stats>((resolve, reject) =>
      bundler(
        {
          context,
          mode: 'production',
          optimization: { minimize: false },
          // These tests run the sources of the plugin.
          resolve: { extensionAlias: { '.js': ['.js', '.ts'] } },
          module: {
            rules: [
              { test: /\.ts$/, loader: script, type: 'javascript/auto', options: { jsc: { parser: { syntax: 'typescript' } } } },
              { test: /\.css$/, type: 'javascript/auto', use: [{ loader: css.loader, options: { emit: config.target !== 'node' } }, 'css-loader'] },
              { test: /\.svg$/, type: 'asset/resource' },
            ],
          },
          plugins: [new css({ filename: 'assets/[name]-[contenthash:8].css' }), new MfecpPlugin(options)],
          ...config,
          output: { path, ...output },
        },
        (error, stats) => (error ? reject(error) : resolve(stats)),
      ),
    )
    const { errors, warnings } = stats.toJson({ all: false, errors: true, warnings: true })
    const files = (await readdir(path, { recursive: true })).filter((file) => file.includes('.')).sort()
    const read = (file: string) => readFile(join(path, file), 'utf8')
    const manifest = files.includes('manifest.json') ? JSON.parse(await read('manifest.json')) : undefined
    return { path, files, read, manifest, errors: errors.map((item) => item.message), warnings: warnings.map((item) => item.message) }
  }

  it('builds modules, stylesheets and the manifest', async () => {
    const { manifest, errors, files, read } = await run({ ...base, exposes: { Card: { entry: './src/Card.js', contract: 2 }, Typed: './src/Typed.ts' } })
    expect(errors).toEqual([])
    expect(manifest).toEqual({
      protocol: '0.1',
      name: 'app',
      version: '1.2.3',
      components: {
        Card: {
          entry: expect.stringMatching(/^\.\/assets\/Card-\w{8}\.js$/),
          css: [expect.stringMatching(/^\.\/assets\/Card-\w{8}\.css$/)],
          contract: 2,
        },
        Typed: { entry: expect.stringMatching(/^\.\/assets\/Typed-\w{8}\.js$/), css: [], types: './Typed.d.ts' },
      },
    })
    for (const { entry, css } of Object.values<{ entry: string; css: string[] }>(manifest.components))
      for (const file of [entry, ...css]) expect(files).toContain(file.slice(2))
    expect(await read('Typed.d.ts')).toMatch(/text: string/)
    // Files whose hashes survive a release of the components.
    expect(files.filter((file) => /^assets\/(framework|runtime)-\w{8}\.js$/.test(file))).toHaveLength(2)
    expect(files.filter((file) => /^assets\/star-\w{8}\.svg$/.test(file))).toHaveLength(1)
  })

  /** Loads the entry over HTTP-like URLs, as a page of another origin does. */
  async function mount(output: Awaited<ReturnType<typeof run>>) {
    const { entry } = output.manifest.components.Card
    // The runtime reads `location`, and Node has none.
    Object.assign(globalThis, { location: { href: 'https://host.test/page' } })
    cleanups.push(() => Reflect.deleteProperty(globalThis, 'location'))
    const module = await import(pathToFileURL(join(output.path, entry)).href)
    return module.default
  }

  it('finds its files from any page', async () => {
    const output = await run({ ...base, base: '/' })
    const card = await mount(output)
    const { star, flag, hydrate, version } = JSON.parse(card.render({ text: '' }))
    const folder = pathToFileURL(output.path).href
    expect(star).toMatch(new RegExp(`^${folder}/assets/star-\\w{8}\\.svg$`))
    expect(flag).toBe('file:///flag.svg')
    expect(hydrate).toBe(false)
    expect(version).toMatch(/^19/)
  })

  it('names the render endpoint and turns hydration on', async () => {
    const output = await run({ ...rendering, base: '/shop', exposes: { Card: './src/Card.js', 'My Card': './src/Card.js' } })
    expect(output.manifest.components['My Card'].render).toBe('/api/mfecp/My%20Card')
    const { flag, hydrate } = JSON.parse((await mount(output)).render({ text: '' }))
    expect(flag).toBe('file:///shop/flag.svg')
    expect(hydrate).toBe(true)
  })

  it('builds a handler in one file, with the URLs of the browser build', async () => {
    const options = { ...rendering, base: '/shop/', exposes: { Card: './src/Card.js', Other: './src/Card.js' } }
    const browser = await run(options)
    const server = await run(options, { target: 'node' })
    expect(server.errors).toEqual([])
    expect(server.files).toEqual(['server.js'])
    const { handler, default: same } = await import(pathToFileURL(join(server.path, 'server.js')).href)
    expect(same).toBe(handler)
    const request = { method: 'POST', body: JSON.stringify({ protocol: '0.1', id: 'a', props: { text: 'hi' } }) }
    const { html } = await (await handler(new Request('https://app.test/api/mfecp/Card', request))).json()
    const plain = await (await handler(new Request('https://app.test/api/mfecp/Other', request))).json()
    expect(plain.html).toBe(html)
    expect(JSON.parse(html)).toMatchObject({
      text: 'hi',
      star: `https://app.test/shop/mfecp/${browser.files.find((file) => file.endsWith('.svg'))}`,
      flag: 'https://app.test/shop/flag.svg',
    })
  })

  it('explains what is missing for server rendering', async () => {
    expect(() => new MfecpPlugin({ ...rendering, origin: undefined })).toThrow('`server` needs `origin`')
    expect((await run(base, { target: ['web', 'es2020'] })).errors).toEqual([])
    for (const target of ['node', 'node24', 'async-node', ['node', 'es2022']])
      await expect(run(base, { target })).rejects.toThrow('a build for Node needs `server`')
  })

  it('keeps the settings of the user', async () => {
    const output = await run(base, {
      output: { filename: 'own/[name].js', chunkFilename: 'own/chunk-[name].js', assetModuleFilename: 'own/[name][ext]', publicPath: 'https://cdn.test/x/' },
      optimization: { minimize: false, runtimeChunk: false, splitChunks: false },
    })
    expect(output.manifest.components.Card.entry).toBe('./own/Card.js')
    expect(output.files.filter((file) => file.startsWith('assets/'))).toEqual([expect.stringMatching(/\.css$/)])
    expect(output.files).toContain('own/star.svg')
    expect(await output.read('own/Card.js')).toContain('https://cdn.test/x/')
    const emitted = await run(rendering, { target: 'node', module: { generator: { asset: { emit: true }, 'asset/resource': { emit: true } }, rules: [{ test: /\.css$/, type: 'asset/source' }, { test: /\.svg$/, type: 'asset/resource' }, { test: /\.ts$/, loader: script, type: 'javascript/auto', options: { jsc: { parser: { syntax: 'typescript' } } } }] } })
    expect(emitted.files).toEqual([expect.stringMatching(/^assets\/star-\w{8}\.svg$/), 'server.js'])
    const server = await run(rendering, {
      target: 'node',
      output: { filename: 'own.js', assetModuleFilename: 'own/[name][ext]', publicPath: 'https://cdn.test/x/' },
    })
    expect(server.files).toEqual(['own.js'])
    expect(await server.read('own.js')).toMatch(/https:\/\/cdn\.test\/x\//)
    expect(await server.read('own.js')).toContain('own/star.svg')
  })

  it('has stable names in development', async () => {
    const { files, manifest } = await run(base, { mode: 'development', devtool: false })
    expect(manifest.components.Card.entry).toBe('./assets/Card.js')
    expect(files).toContain('assets/framework.js')
  })

  it('warns about types that cannot be described, and can leave types out', async () => {
    const exposes = { Untyped: './src/Untyped.ts' }
    const output = await run({ ...base, exposes })
    expect(output.warnings.join()).toContain('mfecp: no types for Untyped')
    expect(output.manifest.components.Untyped).not.toHaveProperty('types')
    const silent = await run({ ...base, exposes, types: false })
    expect(silent.warnings).toEqual([])
  })

  it('keeps the working components in development if another one fails', async () => {
    const { errors, manifest } = await run({ ...base, exposes: { Gone: './src/Gone.js', Card: './src/Card.js' } }, { mode: 'development', devtool: false })
    expect(errors.join()).toContain('Gone')
    expect(manifest.components).toHaveProperty('Card')
  })

  it('leaves the report of a failed build to the bundler', async () => {
    const { errors, manifest } = await run({ ...base, exposes: { Gone: './src/Gone.js' } })
    expect(errors.join()).toContain('Gone')
    expect(errors.join()).not.toContain('processAssets')
    expect(manifest).toBeUndefined()
  })
})

it('gives plain paths where the plugin is missing, as on the pages of the remote', async () => {
  const { publicUrl } = await import('../src/assets.js')
  expect(publicUrl('/flag.svg')).toBe('/flag.svg')
  expect(publicUrl('flag.svg')).toBe('/flag.svg')
  expect(publicUrl('//flags//eu.svg')).toBe('/flags//eu.svg')
})
