import { resolve } from 'node:path'
import { type Manifest, PROTOCOL_VERSION } from '@lordpluha/mfecp-core'
import type { Plugin } from 'vite'

export interface MfecpOptions {
  /** Remote name, used in the manifest and in error messages. */
  name: string
  version: string
  /** Component name -> module whose default export implements the component contract. */
  exposes: Record<string, string>
}

const MANIFEST = 'manifest.json'
const DEV_BASE = '/mfecp/'
const VIRTUAL = 'virtual:mfecp/'
const PREAMBLE = `${VIRTUAL}react-refresh`

const createManifest = ({ name, version }: MfecpOptions, components: Manifest['components']) =>
  JSON.stringify({ protocol: PROTOCOL_VERSION, name, version, components } satisfies Manifest, null, 2)

/**
 * Builds the exposed components as browser ES modules plus a manifest.
 * Use it in a Vite config of its own: the exposed modules must not go through a framework's
 * (TanStack Start's) client build, which only produces entries for its own router.
 */
export function mfecpBuild(options: MfecpOptions): Plugin {
  return {
    name: 'mfecp:build',
    apply: 'build',
    config: () => ({
      // Relative URLs keep the output independent of where it is deployed.
      base: './',
      publicDir: false,
      build: {
        cssCodeSplit: true,
        rollupOptions: {
          input: options.exposes,
          // Without this the bundler may drop the entry's default export.
          preserveEntrySignatures: 'strict',
          output: { format: 'es' },
        },
      },
    }),
    generateBundle(_output, bundle) {
      const components: Manifest['components'] = {}
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== 'chunk' || !chunk.isEntry) continue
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
        components[chunk.name] = { entry: `./${chunk.fileName}`, css: [...css].map((file) => `./${file}`) }
      }
      this.emitFile({ type: 'asset', fileName: MANIFEST, source: createManifest(options, components) })
    },
  }
}

/**
 * Serves the same manifest from the dev server, pointing at untouched source modules,
 * so edits reach the host through Vite's own HMR.
 */
export function mfecpDev(options: MfecpOptions): Plugin {
  let root = process.cwd()
  let reactRefresh = false
  return {
    name: 'mfecp:dev',
    apply: 'serve',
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
}
