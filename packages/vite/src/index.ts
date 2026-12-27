import { posix, resolve } from 'node:path'
import { type Manifest, PROTOCOL_VERSION } from '@lordpluha/mfecp-core'
import { defaultAllowedOrigins, type Plugin, type Rolldown, type UserConfig } from 'vite'

export interface MfecpOptions {
  /** Remote name, used in the manifest and in error messages. */
  name: string
  version: string
  /** Component name -> module whose default export implements the component contract. */
  exposes: Record<string, string>
  /**
   * Origins of the pages that load this remote, such as `https://shop.example.com`.
   * Adds them to the CORS list of `vite` and `vite preview`; `localhost` is always on it.
   * It does not configure your production server: see `docs/guides/cors.md`.
   */
  hosts?: string[]
  /** Public base path of the app, for `mfecpBuild` only. The other plugins read Vite's `base`. */
  base?: string
}

const ASSETS = 'virtual:mfecp-assets'
const MANIFEST = 'manifest.json'
const DEV_BASE = '/mfecp/'
const VIRTUAL = 'virtual:mfecp/'
const PREAMBLE = `${VIRTUAL}react-refresh`

const createManifest = ({ name, version }: MfecpOptions, components: Manifest['components']) =>
  JSON.stringify({ protocol: PROTOCOL_VERSION, name, version, components } satisfies Manifest, null, 2)

/**
 * Provides `publicUrl` from `virtual:mfecp-assets`: the URL of a file in `public/` on the remote's own
 * origin. A plain `/logo.svg` in markup would point at the host page.
 */
function mfecpAssets(publicBase?: string): Plugin {
  const RELATIVE_ROOT = '__MFECP_RELATIVE_ROOT__'
  let base = '/'
  return {
    name: 'mfecp:assets',
    configResolved(config) {
      base = publicBase ?? config.base
    },
    resolveId: (id) => (id === ASSETS ? `\0${ASSETS}` : undefined),
    load(id) {
      if (id !== `\0${ASSETS}`) return
      // With a relative base, only the finished chunk knows how far it is from the root.
      const relative = base === '' || base === './'
      return `const base = ${JSON.stringify(relative ? RELATIVE_ROOT : base)}
export function publicUrl(path) {
  const file = path.replace(/^\\/+/, '')
  if (import.meta.env.SSR) return ${relative ? "'./'" : 'base'} + file
  const url = new URL(file, new URL(base, import.meta.url))
  // On the remote's own pages this matches what the server rendered.
  return url.origin === location.origin ? url.pathname + url.search + url.hash : url.href
}`
    },
    renderChunk(code, chunk) {
      if (!code.includes(RELATIVE_ROOT)) return
      const root = posix.relative(posix.dirname(chunk.fileName), '.')
      return { code: code.replaceAll(RELATIVE_ROOT, root ? `${root}/` : './'), map: null }
    },
  }
}

/** Lists the exposed entry chunks of a finished bundle, with URLs relative to the manifest. */
function collectComponents(bundle: Rolldown.OutputBundle, { exposes }: MfecpOptions, manifestFile: string) {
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

/**
 * For a plain Vite app: serves the exposed components in development and adds them to the app's own
 * build, next to `index.html`. The manifest is at `/mfecp/manifest.json` in both cases.
 */
export function mfecp(options: MfecpOptions): Plugin[] {
  const manifestFile = `${DEV_BASE.slice(1)}${MANIFEST}`
  return [
    ...mfecpDev(options),
    {
      name: 'mfecp:app-build',
      apply: 'build',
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
            },
          },
          // With `base: '/'`, images and lazy chunks used from JS would resolve against the host's origin.
          experimental: config.experimental?.renderBuiltUrl
            ? {}
            : { renderBuiltUrl: (_file, { hostType }) => (hostType === 'js' ? { relative: true } : undefined) },
        } satisfies UserConfig
      },
      generateBundle(_output, bundle) {
        const components = collectComponents(bundle, options, manifestFile)
        this.emitFile({ type: 'asset', fileName: manifestFile, source: createManifest(options, components) })
      },
    },
  ]
}

/**
 * Builds only the exposed components, as browser ES modules plus a manifest.
 * For frameworks that own the client build, such as TanStack Start: use it in a Vite config of its
 * own and ship the output as static files, with `mfecpDev` in the main config.
 */
export function mfecpBuild(options: MfecpOptions): Plugin[] {
  const build: Plugin = {
    name: 'mfecp:build',
    apply: 'build',
    config: () => ({
      // Relative URLs keep the output independent of where it is deployed.
      base: './',
      publicDir: false,
      build: {
        cssCodeSplit: true,
        rolldownOptions: {
          input: options.exposes,
          preserveEntrySignatures: 'strict',
          output: { format: 'es' },
        },
      },
    }),
    generateBundle(_output, bundle) {
      const components = collectComponents(bundle, options, MANIFEST)
      this.emitFile({ type: 'asset', fileName: MANIFEST, source: createManifest(options, components) })
    },
  }
  return [mfecpAssets(options.base ?? '/'), build]
}

/**
 * Serves the same manifest from the dev server, pointing at untouched source modules,
 * so edits reach the host through Vite's own HMR. Also needed in builds, where it provides
 * `virtual:mfecp-assets`.
 */
export function mfecpDev(options: MfecpOptions): Plugin[] {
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
      server.middlewares.use(DEV_BASE + MANIFEST, (_request, response) => {
        const components = Object.fromEntries(
          Object.keys(options.exposes).map((name) => [name, { entry: `/@id/__x00__${VIRTUAL}${name}`, css: [] }]),
        )
        response.setHeader('content-type', 'application/json')
        // This middleware runs before Vite's CORS handling; modules still follow `server.cors`.
        response.setHeader('access-control-allow-origin', '*')
        response.end(createManifest(options, components))
      })
    },
  }
  return [mfecpAssets(), dev]
}
