import {
  type Contract,
  type Manifest,
  type ManifestComponent,
  type RemoteComponent,
  SUPPORTED_PROTOCOLS,
} from './contract.js'
import { MfecpError } from './errors.js'

export interface RemoteReference<C extends Contract = Contract> {
  /** Absolute URL of the remote's manifest. */
  manifest: string
  /** Component name, as listed in the manifest. */
  name: string
  /** Contract number the host was written for. Without it the host accepts any. */
  contract?: number
  /** Never set. Lets `createRemoteComponent` infer the contract from a reference written by `mfecp pull`. */
  types?: C
}

export interface LoadOptions {
  timeoutMs?: number
  /** Replaces the native `import()`. For tests and custom module loaders. */
  importModule?: (url: string) => Promise<unknown>
}

export const DEFAULT_TIMEOUT_MS = 10_000

// One comment covers both webpack and Turbopack: leave the import to the browser.
// Stryker disable next-line ArrowFunction: only the browser tests can load a module over HTTP.
const nativeImport = (url: string): Promise<unknown> => import(/* webpackIgnore: true */ /* @vite-ignore */ url)

// Browsers hide the reason of a cross-origin failure from scripts, so name the usual one.
const corsHint = (url: string) =>
  typeof location !== 'undefined' && new URL(url).origin !== location.origin
    ? `; if it is reachable, check that it sends Access-Control-Allow-Origin for ${location.origin}`
    : ''

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

export function assertProtocol(version: unknown, source: string): void {
  if (!SUPPORTED_PROTOCOLS.includes(version as string))
    throw new MfecpError(
      'PROTOCOL_UNSUPPORTED',
      `${source} uses protocol ${String(version)}, this host supports ${SUPPORTED_PROTOCOLS.join(' and ')}`,
    )
}

export function parseManifest(value: unknown, url: string): Manifest {
  if (!isRecord(value)) throw new MfecpError('MANIFEST_INVALID', `${url} is not an object`)
  // First: the rest of the shape only has a meaning within a known protocol version.
  assertProtocol(value.protocol, url)
  const { name, version, components } = value
  const valid =
    typeof name === 'string' &&
    typeof version === 'string' &&
    isRecord(components) &&
    Object.values(components).every(
      (item) =>
        isRecord(item) &&
        typeof item.entry === 'string' &&
        Array.isArray(item.css) &&
        item.css.every((href) => typeof href === 'string') &&
        (item.render === undefined || typeof item.render === 'string') &&
        (item.types === undefined || typeof item.types === 'string') &&
        (item.contract === undefined || Number.isInteger(item.contract)),
    )
  if (!valid) throw new MfecpError('MANIFEST_INVALID', `${url} does not match the manifest schema`)
  return value as unknown as Manifest
}

const manifests = new Map<string, { manifest: Promise<Manifest>; expires: number }>()

// A page keeps one version of a remote for its lifetime. A server lives through many deployments.
const SERVER_TTL_MS = 10_000

async function fetchManifest(url: string, timeoutMs: number): Promise<Manifest> {
  let body: unknown
  try {
    const response = await fetch(url, {
      credentials: 'omit',
      // Servers have no HTTP cache here, and Next.js would take the option as a ban on static rendering.
      ...(typeof window !== 'undefined' && { cache: 'no-cache' as const }),
      signal: AbortSignal.timeout(timeoutMs),
    })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    body = await response.json()
  } catch (error) {
    throw new MfecpError('MANIFEST_UNAVAILABLE', `cannot load ${url}${corsHint(url)}`, error)
  }
  return parseManifest(body, url)
}

/** Loads a manifest once per page, or every few seconds on a server. Failures are not cached, so a retry fetches again. */
export function loadManifest(url: string, timeoutMs = DEFAULT_TIMEOUT_MS): Promise<Manifest> {
  const cached = manifests.get(url)
  if (cached && cached.expires > Date.now()) return cached.manifest
  const pending = fetchManifest(url, timeoutMs)
  manifests.set(url, { manifest: pending, expires: typeof window === 'undefined' ? Date.now() + SERVER_TTL_MS : Infinity })
  pending.catch(() => manifests.delete(url))
  return pending
}

export function resolveAsset(href: string, manifestUrl: string): string {
  const url = new URL(href, manifestUrl)
  if (url.origin !== new URL(manifestUrl).origin)
    throw new MfecpError('ORIGIN_REFUSED', `${url.href} is not on the origin of ${manifestUrl}`)
  return url.href
}

const stylesheets = new Map<string, Promise<void>>()

/** Adds a stylesheet to the page once. It stays there, because other mounts may use it. */
function loadStylesheet(href: string): Promise<void> {
  const cached = stylesheets.get(href)
  if (cached) return cached
  const pending = new Promise<void>((resolve, reject) => {
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = href
    link.onload = () => resolve()
    link.onerror = () => {
      link.remove()
      stylesheets.delete(href)
      reject(new MfecpError('ENTRY_UNAVAILABLE', `cannot load stylesheet ${href}`))
    }
    document.head.append(link)
  })
  stylesheets.set(href, pending)
  return pending
}

function assertRemoteComponent(module: unknown, url: string): RemoteComponent {
  const component = isRecord(module) ? module.default : undefined
  if (!isRecord(component)) throw new MfecpError('ENTRY_INVALID', `${url} has no default export`)
  assertProtocol(component.protocol, url)
  if (typeof component.mount !== 'function' || !isRecord(component.meta) || !Array.isArray(component.meta.events))
    throw new MfecpError('ENTRY_INVALID', `${url} does not implement the component contract`)
  return component as unknown as RemoteComponent
}

export async function findComponent(
  { manifest: url, name, contract }: RemoteReference,
  timeoutMs: number,
): Promise<{ protocol: string; item: ManifestComponent }> {
  const manifest = await loadManifest(url, timeoutMs)
  const item = Object.hasOwn(manifest.components, name) ? manifest.components[name] : undefined
  if (!item) throw new MfecpError('COMPONENT_UNKNOWN', `${manifest.name} does not expose "${name}"`)
  const offered = item.contract ?? 1
  if (contract !== undefined && contract !== offered)
    throw new MfecpError(
      'CONTRACT_MISMATCH',
      `${manifest.name} offers contract ${offered} of "${name}", this host was written for ${contract}`,
    )
  return { protocol: manifest.protocol, item }
}

const entries = new WeakMap<object, string>()

/** URL of the module that a loaded component came from. */
export const entryOf = (component: object) => entries.get(component)

export async function loadRemoteComponent<C extends Contract>(
  reference: RemoteReference<C>,
  { timeoutMs = DEFAULT_TIMEOUT_MS, importModule = nativeImport }: LoadOptions = {},
): Promise<RemoteComponent<C>> {
  const { item } = await findComponent(reference, timeoutMs)
  const manifestUrl = reference.manifest
  const entry = resolveAsset(item.entry, manifestUrl)
  const css = item.css.map((href) => resolveAsset(href, manifestUrl))
  const [module] = await Promise.all([
    importModule(entry).catch((error: unknown) => {
      throw new MfecpError('ENTRY_UNAVAILABLE', `cannot import ${entry}${corsHint(entry)}`, error)
    }),
    ...css.map(loadStylesheet),
  ])
  // The compile-time contract is a claim about the remote; only its shape is checked here.
  const component = assertRemoteComponent(module, entry)
  entries.set(component, entry)
  return component as unknown as RemoteComponent<C>
}

/**
 * Loads a component before it is needed, such as when the pointer reaches the button that will show it.
 * Mounts then find it loaded. Pass the reference and the options of the mount. Does nothing on a server.
 */
export async function preloadRemoteComponent(reference: RemoteReference, options?: LoadOptions): Promise<void> {
  if (typeof document === 'undefined') return
  // Nobody has asked for the component yet. The mount tries again and reports what is wrong.
  await loadRemoteComponent(reference, options).catch(() => {})
}
