import { type Contract, type RemoteComponent, type ServerComponent, SUPPORTED_PROTOCOLS } from './contract.js'
import { toMfecpError, MfecpError } from './errors.js'
import { findComponent, type RemoteReference, resolveAsset } from './loader.js'
import { type ServerRendered, wrapMarkup } from './ssr.js'

export type { ServerRendered } from './ssr.js'

export interface RenderOptions {
  /** Budget for the whole request. Short by default, because the page waits for it. */
  timeoutMs?: number
  /** Extra headers for the render request, such as a locale. Never sent anywhere but to the remote. */
  headers?: Record<string, string>
  /** Defaults to `console.error`. If it throws, so does the call: use that to fail a static build. */
  onError?: (error: MfecpError) => void
}

/**
 * For host servers: asks the remote to render a component. Pass the result to the component as `ssr`.
 *
 * Rejects only if `onError` throws. Without a result the component renders in the browser, so an outage of the remote's
 * server costs the page its server-rendered HTML and nothing else.
 */
export async function renderRemoteComponent<C extends Contract>(
  reference: RemoteReference<C>,
  props: C['props'],
  { timeoutMs = 2_000, headers, onError = console.error }: RenderOptions = {},
): Promise<ServerRendered<C> | undefined> {
  try {
    const signal = AbortSignal.timeout(timeoutMs)
    const { protocol, item } = await findComponent(reference, timeoutMs)
    if (!item.render) return undefined
    const url = resolveAsset(item.render, reference.manifest)
    const id = `mfecp-${crypto.randomUUID().slice(0, 8)}`
    // In the remote's version, which may be older than ours.
    const body = JSON.stringify({ protocol, id, props })
    let html: unknown
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { ...headers, 'content-type': 'application/json' },
        body,
        // A redirect could carry the props to another origin.
        redirect: 'error',
        signal,
      })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      html = ((await response.json()) as { html?: unknown } | null)?.html
    } catch (error) {
      throw new MfecpError('RENDER_FAILED', `cannot render on ${url}`, error)
    }
    if (typeof html !== 'string') throw new MfecpError('RENDER_FAILED', `${url} returned no HTML`)
    const stylesheets = item.css.map((href) => resolveAsset(href, reference.manifest))
    const entry = resolveAsset(item.entry, reference.manifest)
    return { id, entry, markup: wrapMarkup(id, html, stylesheets), props: JSON.parse(body).props }
  } catch (error) {
    onError(toMfecpError(error))
    return undefined
  }
}

const json = (status: number, body: object) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store' } })

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/**
 * For remote servers: a Fetch API handler that renders exposed components. The last segment of the
 * path is the component name. It is public like any page of the remote: props are untrusted input.
 */
export function createRenderHandler(
  components: Record<string, RemoteComponent | ServerComponent>,
): (request: Request) => Promise<Response> {
  return async (request) => {
    if (request.method !== 'POST') return json(405, { error: 'Use POST' })
    // Compared encoded, so that a malformed path is simply unknown.
    const segment = new URL(request.url).pathname.split('/').pop()
    const [name, component] = Object.entries(components).find(([key]) => encodeURIComponent(key) === segment) ?? []
    if (!component) return json(404, { error: 'Unknown component' })
    if (!('render' in component)) {
      console.error(new Error(`mfecp: ${name} resolved to its browser build, which cannot render`))
      return json(500, { error: 'Rendering failed' })
    }
    const body: unknown = await request.json().catch(() => undefined)
    if (!isObject(body) || !isObject(body.props) || typeof body.id !== 'string' || !/^[\w-]{1,64}$/.test(body.id))
      return json(400, { error: 'Expected { protocol, id, props }' })
    if (!SUPPORTED_PROTOCOLS.includes(body.protocol as string))
      return json(400, { error: `This remote uses protocol ${SUPPORTED_PROTOCOLS.join(' and ')}` })
    try {
      return json(200, { html: await component.render(body.props, { id: body.id }) })
    } catch (error) {
      console.error(error)
      return json(500, { error: 'Rendering failed' })
    }
  }
}
