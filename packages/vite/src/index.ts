import { once } from 'node:events'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { posix, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describeExposed } from '@lordpluha/mfecp-cli'
import { type Manifest, PROTOCOL_VERSION } from '@lordpluha/mfecp-core'
import { defaultAllowedOrigins, type Plugin, type ResolvedConfig, type Rolldown, type UserConfig } from 'vite'

export interface MfecpOptions {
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
  /**
   * Origins of the pages that load this remote, such as `https://shop.example.com`.
   * Adds them to the CORS list of `vite` and `vite preview`; `localhost` is always on it.
   * It does not configure your production server: see `docs/guides/cors.md`.
   */
  hosts?: string[]
  /**
   * Path of the render endpoint, such as `/api/mfecp`. Turns on server rendering for hosts that ask for
   * it. In development `mfecp` answers there itself; in production you mount `virtual:mfecp-server`.
   */
  server?: string
  /**
   * Public origin of this remote, such as `https://reviews.example.com`. Builds with `server` need it
   * for the image URLs in server-rendered HTML.
   */
  origin?: string
  /** Public base path of the app, for `mfecpBuild` only. The other plugins read Vite's `base`. */
  base?: string
}

/** Options with one form of `exposes`. */
interface Resolved extends Omit<MfecpOptions, 'exposes'> {
  exposes: Record<string, string>
  contracts: Record<string, number | undefined>
}

function resolveOptions(options: MfecpOptions): Resolved {
  const items = Object.entries(options.exposes).map(([name, item]) => [name, typeof item === 'string' ? { entry: item } : item] as const)
  return {
    ...options,
    exposes: Object.fromEntries(items.map(([name, item]) => [name, item.entry])),
    contracts: Object.fromEntries(items.map(([name, item]) => [name, item.contract])),
  }
}

const typesFile = (name: string) => `${encodeURIComponent(name)}.d.ts`
/** A JavaScript module has no types to publish. */
const hasTypes = ({ types = true, exposes }: Resolved, name: string) => types && /\.[mc]?tsx?$/.test(exposes[name]!)

const ASSETS = 'virtual:mfecp-assets'
const SERVER = 'virtual:mfecp-server'
const CORE_SERVER = fileURLToPath(import.meta.resolve('@lordpluha/mfecp-core/server'))
const MANIFEST = 'manifest.json'
const DEV_BASE = '/mfecp/'
const VIRTUAL = 'virtual:mfecp/'
const PREAMBLE = `${VIRTUAL}react-refresh`

function createManifest({ name, version, server, contracts }: Resolved, components: Manifest['components']) {
  const items = Object.entries(components).map(([key, item]) => [
    key,
    // JSON leaves out what is undefined.
    { ...item, contract: contracts[key], render: server && joinUrl('/', server, encodeURIComponent(key)) },
  ])
  const manifest: Manifest = { protocol: PROTOCOL_VERSION, name, version, components: Object.fromEntries(items) }
  return JSON.stringify(manifest, null, 2)
}

/** Runs a Fetch API handler for a request of Vite's Node server. */
async function respond(handler: (request: Request) => Promise<Response>, request: IncomingMessage, response: ServerResponse) {
  const chunks: Buffer[] = []
  request.on('data', (chunk: Buffer) => chunks.push(chunk))
  await once(request, 'end')
  const result = await handler(
    new Request(new URL(request.url ?? '/', 'http://localhost'), {
      method: request.method,
      headers: { 'content-type': 'application/json' },
      ...(request.method === 'POST' && { body: Buffer.concat(chunks) }),
    }),
  )
  response.writeHead(result.status, Object.fromEntries(result.headers))
  response.end(await result.text())
}

const joinUrl = (...parts: string[]) => parts.join('/').replace(/(?<!:)\/{2,}/g, '/')

/**
 * What every mode needs: `virtual:mfecp-assets`, `virtual:mfecp-server`, and absolute asset URLs in
 * server-rendered HTML, because that HTML is inserted into pages of another origin.
 */
function mfecpShared(options: Resolved, publicBase?: string): Plugin {
  const RELATIVE_ROOT = '__MFECP_RELATIVE_ROOT__'
  let config: ResolvedConfig
  return {
    name: 'mfecp:shared',
    config(user, { command }) {
      if (command === 'build' && options.server && !options.origin)
        throw new Error('mfecp: `server` needs `origin`, the public origin of this remote, such as https://reviews.example.com')
      const define = { __MFECP_HYDRATE__: JSON.stringify(Boolean(options.server)) }
      if (command !== 'build' || !options.origin || user.experimental?.renderBuiltUrl) return { define }
      const base = user.base ?? '/'
      return {
        define,
        experimental: {
          renderBuiltUrl: (file, { ssr }) => (ssr ? joinUrl(options.origin!, base, file) : undefined),
        },
      }
    },
    configResolved(resolved) {
      config = resolved
    },
    resolveId(id) {
      if (id === ASSETS) return `\0${ASSETS}`
      // `vite build --ssr virtual:mfecp-server` arrives as a path below the root.
      if (id === SERVER || id === resolve(config.root, SERVER)) return `\0${SERVER}`
    },
    load(id) {
      if (id === `\0${SERVER}`) {
        const names = Object.keys(options.exposes)
        // Absolute: a strict package manager does not let the app import our dependencies.
        return `import { createRenderHandler } from ${JSON.stringify(CORE_SERVER)}
${names.map((name, index) => `import c${index} from ${JSON.stringify(resolve(config.root, options.exposes[name]!))}`).join('\n')}
export const handler = createRenderHandler({ ${names.map((name, index) => `${JSON.stringify(name)}: c${index}`).join(', ')} })
export default handler`
      }
      if (id !== `\0${ASSETS}`) return
      const base = publicBase ?? config.base
      // With a relative base, only the finished chunk knows how far it is from the root.
      const relative = base === '' || base === './'
      const root = JSON.stringify(relative ? RELATIVE_ROOT : base)
      const origin = options.origin ?? config.server.origin
      const absolute = Boolean(options.server && origin)
      // `base` is a variable, because Vite rewrites `new URL('literal', import.meta.url)`.
      return `const base = ${root}
const toFile = (path) => path.replace(/^\\/+/, '')
export function publicUrl(path) {
  if (import.meta.env.SSR) return ${absolute ? JSON.stringify(joinUrl(origin!, relative ? '/' : base, '/')) : relative ? "'./'" : 'base'} + toFile(path)
  const url = new URL(toFile(path), new URL(base, import.meta.url))
  // On the remote's own pages this matches what the server rendered.
  return ${absolute ? 'false' : 'url.origin === location.origin'} ? url.pathname + url.search + url.hash : url.href
}`
    },
    renderChunk(code, chunk) {
      if (!code.includes(RELATIVE_ROOT)) return
      const root = posix.relative(posix.dirname(chunk.fileName), '.')
      return { code: code.replaceAll(RELATIVE_ROOT, root ? `${root}/` : './'), map: null }
    },
  }
}

/**
 * Gives the framework a file of its own. Its hash then survives a release of the components, so returning
 * visitors download only what has changed. Other packages stay where the bundler puts them: one that only
 * a lazy component uses must not load up front.
 */
const FRAMEWORK = /[\\/]node_modules[\\/](?:react|react-dom|scheduler|vue|@vue|svelte|@angular|rxjs|tslib)[\\/]/
const splitFramework = (output: Rolldown.OutputOptions | Rolldown.OutputOptions[] | undefined) =>
  Array.isArray(output) || output?.codeSplitting !== undefined || output?.manualChunks || output?.advancedChunks
    ? undefined
    : { codeSplitting: { groups: [{ name: 'framework', test: FRAMEWORK }] } }

/** Lists the exposed entry chunks of a finished bundle, with URLs relative to the manifest. */
function collectComponents(bundle: Rolldown.OutputBundle, { exposes }: Resolved, manifestFile: string) {
  const toUrl = (file: string) => {
    const path = posix.relative(posix.dirname(manifestFile), file)
    return path.startsWith('.') ? path : `./${path}`
  }
  const components: Manifest['components'] = {}
  for (const chunk of Object.values(bundle)) {
    if (chunk.type !== 'chunk' || !chunk.isEntry || !Object.hasOwn(exposes, chunk.name)) continue
    // The entry's own CSS and that of the chunks it imports statically.
    const css = new Set<string>()
    const seen = new Set<string>()
    const visit = (fileName: string) => {
      const item = bundle[fileName]
      if (seen.has(fileName) || item?.type !== 'chunk') return
      seen.add(fileName)
      item.imports.forEach(visit)
      for (const file of item.viteMetadata?.importedCss ?? []) css.add(file)
    }
    visit(chunk.fileName)
    components[chunk.name] = { entry: toUrl(chunk.fileName), css: [...css].map(toUrl) }
  }
  return components
}

/** Adds the manifest and the contracts' types to a finished bundle. */
function emitManifest(context: Rolldown.PluginContext, bundle: Rolldown.OutputBundle, options: Resolved, root: string, manifestFile: string) {
  const components = collectComponents(bundle, options, manifestFile)
  for (const [name, item] of Object.entries(components)) {
    if (!hasTypes(options, name)) continue
    try {
      const source = describeExposed(resolve(root, options.exposes[name]!))
      context.emitFile({ type: 'asset', fileName: posix.join(posix.dirname(manifestFile), typesFile(name)), source })
      item.types = `./${typesFile(name)}`
    } catch (error) {
      // The component itself works, so this does not stop the build. `mfecp check` reports missing types.
      context.warn(`mfecp: no types for ${name}. ${(error as Error).message}`)
    }
  }
  context.emitFile({ type: 'asset', fileName: manifestFile, source: createManifest(options, components) })
}

/**
 * For a plain Vite app: serves the exposed components in development and adds them to the app's own
 * build, next to `index.html`. The manifest is at `/mfecp/manifest.json` in both cases.
 */
export function mfecp(userOptions: MfecpOptions): Plugin[] {
  const options = resolveOptions(userOptions)
  let root = process.cwd()
  const manifestFile = `${DEV_BASE.slice(1)}${MANIFEST}`
  return [
    ...mfecpDev(userOptions),
    {
      name: 'mfecp:dev-server',
      apply: 'serve',
      configureServer(server) {
        if (!options.server) return
        // Compile now. The first render would otherwise take longer than a host is willing to wait.
        server.httpServer?.once('listening', () => {
          // An error is reported by the first request.
          server.ssrLoadModule(SERVER).catch(() => {})
        })
        server.middlewares.use(joinUrl('/', options.server), async (request, response, next) => {
          try {
            const { handler } = await server.ssrLoadModule(SERVER)
            await respond(handler, request, response)
          } catch (error) {
            next(error)
          }
        })
      },
    },
    {
      name: 'mfecp:app-build',
      apply: (_config, { command, isSsrBuild }) => command === 'build' && !isSsrBuild,
      config(config: UserConfig) {
        const root = resolve(config.root ?? '.')
        const input = config.build?.rolldownOptions?.input ?? config.build?.rollupOptions?.input
        if (Array.isArray(input)) throw new Error('mfecp: use an object for build.rolldownOptions.input, not an array')
        const pages = typeof input === 'object' ? input : { index: input ?? resolve(root, 'index.html') }
        const clash = Object.keys(options.exposes).find((name) => Object.hasOwn(pages, name))
        if (clash) throw new Error(`mfecp: "${clash}" is both an exposed component and a build input`)
        return {
          build: {
            rolldownOptions: {
              input: { ...pages, ...options.exposes },
              // Without this the bundler may drop the entry's default export.
              preserveEntrySignatures: 'strict',
              output: splitFramework(config.build?.rolldownOptions?.output),
            },
          },
          // With `base: '/'`, images and lazy chunks used from JS would resolve against the host's origin.
          experimental: {
            renderBuiltUrl: (file, context) =>
              config.experimental?.renderBuiltUrl?.(file, context) ??
              (context.hostType === 'js' ? { relative: true } : undefined),
          },
        } satisfies UserConfig
      },
      configResolved(config) {
        root = config.root
      },
      generateBundle(_output, bundle) {
        emitManifest(this, bundle, options, root, manifestFile)
      },
    },
  ]
}

/**
 * Builds only the exposed components, as browser ES modules plus a manifest.
 * For frameworks that own the client build, such as TanStack Start: use it in a Vite config of its
 * own and ship the output as static files under `/mfecp/`, with `mfecpDev` in the main config.
 *
 * `vite build --ssr virtual:mfecp-server` with the same config builds the render endpoint as one file,
 * `server.js`, for a framework that has its own bundler, such as Next.js. The class names in its HTML
 * match the stylesheets only because Vite has built both.
 */
export function mfecpBuild(userOptions: MfecpOptions): Plugin[] {
  const options = resolveOptions(userOptions)
  let root = process.cwd()
  const serverBuild: Plugin = {
    name: 'mfecp:server-build',
    apply: (_config, { command, isSsrBuild }) => command === 'build' && Boolean(isSsrBuild),
    config: () => ({
      // Where the files of the browser build are served.
      base: joinUrl('/', options.base ?? '/', DEV_BASE),
      publicDir: false,
      // With a framework copy of its own. Next.js, for one, gives route handlers a React that cannot render.
      ssr: { noExternal: true },
      build: { rolldownOptions: { output: { entryFileNames: 'server.js' } } },
    }),
  }
  const build: Plugin = {
    name: 'mfecp:build',
    apply: (_config, { command, isSsrBuild }) => command === 'build' && !isSsrBuild,
    config: (config) => ({
      // Relative URLs keep the output independent of where it is deployed.
      base: './',
      publicDir: false,
      build: {
        cssCodeSplit: true,
        rolldownOptions: {
          input: options.exposes,
          preserveEntrySignatures: 'strict',
          output: { format: 'es', ...splitFramework(config.build?.rolldownOptions?.output) },
        },
      },
    }),
    configResolved(config) {
      root = config.root
    },
    generateBundle(_output, bundle) {
      emitManifest(this, bundle, options, root, MANIFEST)
    },
  }
  // The shared plugin reads `base`, so the server build has to set it first.
  return [serverBuild, mfecpShared(options, options.base ?? '/'), build]
}

/**
 * Serves the same manifest from the dev server, pointing at untouched source modules,
 * so edits reach the host through Vite's own HMR. Also needed in builds, where it provides
 * `virtual:mfecp-assets`.
 */
export function mfecpDev(userOptions: MfecpOptions): Plugin[] {
  const options = resolveOptions(userOptions)
  let root = process.cwd()
  let reactRefresh = false
  const dev: Plugin = {
    name: 'mfecp:dev',
    apply: 'serve',
    config: (config) => ({
      // Set explicitly, because Nitro turns CORS off when nobody has.
      server: config.server?.cors === undefined ? { cors: { origin: [defaultAllowedOrigins, ...(options.hosts ?? [])] } } : {},
      optimizeDeps: {
        // Let Vite's first scan see the exposed modules. Otherwise it discovers their dependencies when a
        // host asks for them and re-bundles, and the page briefly runs two copies of React.
        // Setting `entries` turns off the default search for HTML files, hence `index.html`.
        entries: [
          ...(config.optimizeDeps?.entries ? [] : ['index.html']),
          ...Object.values(options.exposes).map((file) => file.replace(/^\.\//, '')),
        ],
      },
    }),
    configResolved(config) {
      root = config.root
      reactRefresh = config.plugins.some((plugin) => plugin.name.startsWith('vite:react'))
    },
    resolveId(id) {
      return id.startsWith(VIRTUAL) ? `\0${id}` : undefined
    },
    load(id) {
      if (id === `\0${PREAMBLE}`)
        // Vite injects this into its own index.html. A foreign host page has no such HTML.
        return `import { injectIntoGlobalHook } from '/@react-refresh'
injectIntoGlobalHook(window)
window.$RefreshReg$ ??= () => {}
window.$RefreshSig$ ??= () => (type) => type`
      if (!id.startsWith(`\0${VIRTUAL}`)) return
      const file = options.exposes[id.slice(VIRTUAL.length + 1)]
      if (!file) return
      const source = JSON.stringify(resolve(root, file))
      return `${reactRefresh ? `import '${PREAMBLE}'\n` : ''}export { default } from ${source}`
    },
    configureServer(server) {
      const { config, httpServer } = server
      httpServer?.once('listening', () => {
        const address = httpServer.address()
        // Without an origin, Vite's asset URLs start with `/` and would point at the host page.
        // A custom `server.host` means other machines may connect, so the right origin is unknown.
        if (config.server.origin || config.server.host || !address || typeof address === 'string') return
        config.server.origin = `${config.server.https ? 'https' : 'http'}://localhost:${address.port}`
      })
      for (const [name, file] of Object.entries(options.exposes))
        if (hasTypes(options, name))
          server.middlewares.use(DEV_BASE + typesFile(name), (_request, response) => {
            try {
              response.end(describeExposed(resolve(root, file)))
            } catch (error) {
              config.logger.warn(`mfecp: no types for ${name}. ${(error as Error).message}`)
              response.writeHead(500).end((error as Error).message)
            }
          })
      server.middlewares.use(DEV_BASE + MANIFEST, (_request, response) => {
        const components = Object.fromEntries(
          Object.keys(options.exposes).map((name) => [
            name,
            {
              entry: `/@id/__x00__${VIRTUAL}${name}`,
              css: [],
              types: hasTypes(options, name) ? `./${typesFile(name)}` : undefined,
            },
          ]),
        )
        response.setHeader('content-type', 'application/json')
        // This middleware runs before Vite's CORS handling; modules still follow `server.cors`.
        response.setHeader('access-control-allow-origin', '*')
        response.end(createManifest(options, components))
      })
    },
  }
  return [mfecpShared(options), dev]
}
