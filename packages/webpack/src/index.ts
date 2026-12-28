import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describeExposed } from '@lordpluha/mfecp-cli'
import { type Manifest, PROTOCOL_VERSION } from '@lordpluha/mfecp-core'
import type { Compiler, Configuration } from 'webpack'

export interface MfecpPluginOptions {
  /** Remote name, used in the manifest and in error messages. */
  name: string
  version: string
  /**
   * Component name -> module whose default export implements the component contract. Raise `contract`,
   * which starts at 1, with a change that breaks hosts.
   */
  exposes: Record<string, string | { entry: string; contract?: number }>
  /** Publish the contracts' types next to the manifest, for `mfecp pull` and `mfecp check`. Default true. */
  types?: boolean
  /** Path of the render endpoint, such as `/api/mfecp`. Its handler comes from a configuration for Node. */
  server?: string
  /** Public origin of this remote, such as `https://reviews.example.com`. Needed with `server`. */
  origin?: string
  /** Public base path of the app. The output of the browser build is served from `mfecp/` below it. Default `/`. */
  base?: string
}

/** What this plugin needs of a compiler. webpack and Rspack have it in common, but not their types. */
interface AnyCompiler {
  options: object
  context: string
  webpack: object
  hooks: object
}

const CORE_SERVER = fileURLToPath(import.meta.resolve('@lordpluha/mfecp-core/server'))
const PUBLIC_PATH = fileURLToPath(new URL('./public-path.js', import.meta.url))
const FRAMEWORK = /[\\/]node_modules[\\/](?:react|react-dom|scheduler|vue|@vue|svelte|@angular|rxjs|tslib)[\\/]/
const joinUrl = (...parts: string[]) => parts.join('/').replace(/(?<!:)\/{2,}/g, '/')
const isNode = (target: Configuration['target']) =>
  [target].flat().some((item) => typeof item === 'string' && /^(?:async-)?node/.test(item))

/**
 * Builds the exposed components, and nothing else: give it a configuration of its own, next to that of the app.
 *
 * - With a browser target: ES modules, stylesheets and `manifest.json`. Serve the output under `/mfecp/`.
 * - With `target: 'node'`: `server.js`, whose export `handler` answers the render endpoint.
 */
export class MfecpPlugin {
  readonly #options: MfecpPluginOptions
  readonly #entries: Array<[name: string, item: { entry: string; contract?: number }]>

  constructor(options: MfecpPluginOptions) {
    if (options.server && !options.origin)
      throw new Error('mfecp: `server` needs `origin`, the public origin of this remote, such as https://reviews.example.com')
    this.#options = options
    this.#entries = Object.entries(options.exposes).map(([name, item]) => [name, typeof item === 'string' ? { entry: item } : item])
  }

  apply(anyCompiler: AnyCompiler): void {
    const compiler = anyCompiler as Compiler
    const { options } = compiler
    const { base = '/', server, origin } = this.#options
    // Plugins run before the bundler fills in its defaults, so what is set here is only replaced by the user.
    options.output.module = true
    // Newer versions of webpack no longer need it.
    Object.assign(options.experiments, { outputModule: true })
    new compiler.webpack.DefinePlugin({
      __MFECP_HYDRATE__: JSON.stringify(Boolean(server)),
      __MFECP_BASE__: JSON.stringify(joinUrl('/', base, '/')),
    }).apply(compiler)
    if (isNode(options.target)) this.#server(compiler, joinUrl(origin ?? '', base, 'mfecp/'))
    else this.#browser(compiler)
  }

  #browser(compiler: Compiler) {
    const { options } = compiler
    const { output, optimization } = options
    options.target ??= ['web', 'es2022']
    options.entry = Object.fromEntries(
      this.#entries.map(([name, { entry }]) => [name, { import: [PUBLIC_PATH, resolve(compiler.context, entry)], library: { type: 'module' } }]),
    )
    const file = options.mode === 'development' ? '[name]' : '[name]-[contenthash:8]'
    output.filename ??= `assets/${file}.js`
    output.chunkFilename ??= `assets/${file}.js`
    output.assetModuleFilename ??= 'assets/[name]-[contenthash:8][ext]'
    // The page belongs to the host, so files are found relative to the module that asks for them.
    output.publicPath ??= 'auto'
    // Components of one remote share their framework, also in memory.
    optimization.runtimeChunk ??= { name: () => 'runtime' }
    optimization.splitChunks ??= {}
    if (optimization.splitChunks)
      // A file of its own: its hash survives a release of the components.
      optimization.splitChunks.cacheGroups = {
        framework: { name: 'framework', test: FRAMEWORK, chunks: 'all', enforce: true },
        ...optimization.splitChunks.cacheGroups,
      }

    const { Compilation, sources } = compiler.webpack
    compiler.hooks.thisCompilation.tap('MfecpPlugin', (compilation) => {
      // After the hashes in the file names are final.
      compilation.hooks.processAssets.tap({ name: 'MfecpPlugin', stage: Compilation.PROCESS_ASSETS_STAGE_REPORT }, () => {
        // Nothing will be written, and Rspack has already dropped the chunks.
        if (compilation.errors.length && !options.optimization.emitOnErrors) return
        const emit = (name: string, source: string) => compilation.emitAsset(name, new sources.RawSource(source))
        const { name, version, server, types = true } = this.#options
        const components: Manifest['components'] = {}
        for (const [key, { entry, contract }] of this.#entries) {
          const files = compilation.entrypoints.get(key)?.getFiles() ?? []
          const script = compilation.entrypoints.get(key)?.getEntrypointChunk()
          const own = [...(script?.files ?? [])].find((file) => /\.m?js$/.test(file))
          // This component has failed, and the bundler reports why.
          if (!own) continue
          components[key] = {
            entry: `./${own}`,
            css: files.filter((file) => file.endsWith('.css')).map((file) => `./${file}`),
            ...(contract !== undefined && { contract }),
            ...(server && { render: joinUrl('/', server, encodeURIComponent(key)) }),
          }
          if (!types || !/\.[mc]?tsx?$/.test(entry)) continue
          try {
            const typesFile = `${encodeURIComponent(key)}.d.ts`
            emit(typesFile, describeExposed(resolve(compiler.context, entry)))
            components[key].types = `./${typesFile}`
          } catch (error) {
            // The component itself works, so this does not stop the build. `mfecp check` reports missing types.
            const { WebpackError } = compiler.webpack
            compilation.warnings.push(new WebpackError(`mfecp: no types for ${key}. ${(error as Error).message}`))
          }
        }
        const manifest: Manifest = { protocol: PROTOCOL_VERSION, name, version, components }
        emit('manifest.json', JSON.stringify(manifest, null, 2))
      })
    })
  }

  #server(compiler: Compiler, publicPath: string) {
    const { options } = compiler
    if (!this.#options.server) throw new Error('mfecp: a build for Node needs `server`, the path of the render endpoint')
    const lines = this.#entries.map(([, { entry }], index) => `import c${index} from ${JSON.stringify(resolve(compiler.context, entry))}`)
    const names = this.#entries.map(([name], index) => `${JSON.stringify(name)}: c${index}`)
    // Absolute: a strict package manager does not let the app import our dependencies.
    const source = `import { createRenderHandler } from ${JSON.stringify(CORE_SERVER)}
${lines.join('\n')}
export const handler = createRenderHandler({ ${names.join(', ')} })
export default handler`
    options.entry = {
      server: { import: [`data:text/javascript,${encodeURIComponent(source)}`], library: { type: 'module' } },
    }
    options.output.filename ??= '[name].js'
    // One file, because another bundler may take it in, and chunks would get lost there.
    options.output.asyncChunks ??= false
    // The same names as in the browser build, which has already written these files.
    options.output.assetModuleFilename ??= 'assets/[name]-[contenthash:8][ext]'
    options.output.publicPath ??= publicPath
    options.module.generator ??= {}
    // Rspack reads only the second one.
    options.module.generator.asset = { emit: false, ...options.module.generator.asset }
    options.module.generator['asset/resource'] = { emit: false, ...options.module.generator['asset/resource'] }
  }
}
