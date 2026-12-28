// @vitest-environment happy-dom
import { beforeEach, expect, it, vi } from 'vitest'
import {
  createSession,
  createTarget,
  loadManifest,
  loadRemoteComponent,
  type MountContext,
  preloadRemoteComponent,
  PROTOCOL_VERSION,
  type RemoteComponent,
  type ServerRendered,
} from '../src/index.js'
import { wrapMarkup } from '../src/ssr.js'

interface C {
  props: { n: number }
  events: object
}

const flush = () => new Promise((resolve) => setTimeout(resolve))
const origin = 'https://reviews.example'
let page = 0
/** Stylesheets and manifests are cached per page, so each test uses a path of its own. */
let manifest: string
let links: HTMLLinkElement[]

beforeEach(() => {
  manifest = `${origin}/${++page}/manifest.json`
  document.body.innerHTML = '<main></main>'
  links = []
  // Collected and not inserted: the environment would try to load them.
  vi.spyOn(document.head, 'append').mockImplementation((link) => void links.push(link as HTMLLinkElement))
  const components = { Card: { entry: './card.js', css: ['./card.css'] } }
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json({ protocol: PROTOCOL_VERSION, name: 'r', version: '1', components })),
  )
})

function exposed(hydrates?: boolean) {
  const contexts: Array<MountContext<C> & { target: HTMLElement; before: string; hidden: boolean; connected: boolean }> = []
  const update = vi.fn()
  const component: RemoteComponent<C> = {
    protocol: PROTOCOL_VERSION,
    meta: { name: 'Card', events: [], hydrates },
    async mount(target, context) {
      contexts.push({ ...context, target, before: document.body.innerHTML, hidden: target.hidden === true, connected: target.isConnected })
      if (!context.hydrateId) target.innerHTML = '<b>browser</b>'
      return { update, unmount() {} }
    },
  }
  return { component, contexts, update }
}

const load = (component: RemoteComponent<C>) => {
  const result = loadRemoteComponent<C>({ manifest, name: 'Card' }, { importModule: async () => ({ default: component }) })
  result.catch(() => {})
  return result
}

it('asks the browser to revalidate the manifest, and then keeps it', async () => {
  vi.useFakeTimers()
  await loadManifest(manifest)
  vi.advanceTimersByTime(1e9)
  await loadManifest(manifest)
  vi.useRealTimers()
  expect(fetch).toHaveBeenCalledExactlyOnceWith(manifest, expect.objectContaining({ cache: 'no-cache' }))
})

it('suggests CORS for another origin, and only for that', async () => {
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')))
  await expect(loadManifest(manifest)).rejects.toThrow(`check that it sends Access-Control-Allow-Origin for ${location.origin}`)
  vi.stubGlobal('location', { origin })
  await expect(loadManifest(manifest)).rejects.toThrow(/manifest\.json$/)
  vi.unstubAllGlobals()
})

it('adds a stylesheet once and waits for it', async () => {
  const settled = vi.fn()
  const both = [load(exposed().component).then(settled), load(exposed().component).then(settled)]
  await flush()
  expect(links).toHaveLength(1)
  expect(links[0]).toMatchObject({ tagName: 'LINK', rel: 'stylesheet', href: new URL('./card.css', manifest).href })
  expect(settled).not.toHaveBeenCalled()
  links[0]!.dispatchEvent(new Event('load'))
  await Promise.all(both)
})

it('removes a stylesheet that failed, and requests it again on retry', async () => {
  const first = load(exposed().component)
  await flush()
  const remove = vi.spyOn(links[0]!, 'remove')
  links[0]!.dispatchEvent(new Event('error'))
  await expect(first).rejects.toMatchObject({
    code: 'ENTRY_UNAVAILABLE',
    message: `[ENTRY_UNAVAILABLE] cannot load stylesheet ${new URL('./card.css', manifest).href}`,
  })
  expect(remove).toHaveBeenCalledOnce()
  const second = load(exposed().component)
  await flush()
  links[1]!.dispatchEvent(new Event('load'))
  await second
})

it('preloads everything that a mount needs', async () => {
  const importModule = vi.fn(async () => ({ default: exposed().component }))
  const preloaded = preloadRemoteComponent({ manifest, name: 'Card' }, { importModule })
  await flush()
  links[0]!.dispatchEvent(new Event('load'))
  await expect(preloaded).resolves.toBeUndefined()
  expect(importModule).toHaveBeenCalledExactlyOnceWith(new URL('./card.js', manifest).href)
  await load(exposed().component)
  expect(fetch).toHaveBeenCalledOnce()
  expect(links).toHaveLength(1)
})

it('leaves the failure of a preload to the mount', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 503 })))
  await expect(preloadRemoteComponent({ manifest, name: 'Card' })).resolves.toBeUndefined()
  await expect(load(exposed().component)).rejects.toMatchObject({ code: 'MANIFEST_UNAVAILABLE' })
  expect(fetch).toHaveBeenCalledTimes(2)
})

/** A page with server-rendered HTML, and a session that mounts `component` into it. */
async function mountRendered(component: RemoteComponent<C>, props: C['props'], entry = './card.js') {
  const host = document.querySelector('main')!
  const ssr: ServerRendered<C> = {
    id: 'mfecp-1',
    entry: new URL(entry, manifest).href,
    markup: wrapMarkup('mfecp-1', '<b>server</b>', ['https://reviews.example/a.css']),
    props: { n: 1 },
  }
  host.innerHTML = ssr.markup
  const target = createTarget(host, ssr)
  const onReady = vi.fn()
  const onError = vi.fn()
  createSession<C>({ target, props, ssr, load: () => load(component), onEvent() {}, onReady, onError })
  await flush()
  links[0]!.dispatchEvent(new Event('load'))
  await flush()
  expect(onError).not.toHaveBeenCalled()
  expect(onReady).toHaveBeenCalledOnce()
  return target
}

it('hydrates with the props of the server, then applies the current ones', async () => {
  const { component, contexts, update } = exposed(true)
  const target = await mountRendered(component, { n: 2 })
  expect(contexts[0]).toMatchObject({ target, hydrateId: 'mfecp-1', props: { n: 1 } })
  expect(target.innerHTML).toBe('<b>server</b>')
  expect(update).toHaveBeenCalledExactlyOnceWith({ n: 2 })
})

it('does not update after hydration when the props are the same', async () => {
  const { component, update } = exposed(true)
  await mountRendered(component, { n: 1 })
  expect(update).not.toHaveBeenCalled()
})

it.each([
  ['a component that cannot hydrate', undefined, './card.js'],
  ['another version of the component', true, './card-old.js'],
])('swaps the HTML for %s only when the new one is complete', async (_name, hydrates, entry) => {
  const { component, contexts } = exposed(hydrates)
  const target = await mountRendered(component, { n: 1 }, entry)
  expect(contexts[0]).not.toHaveProperty('hydrateId')
  // In the page while it mounts, because components may measure themselves.
  expect(contexts[0]).toMatchObject({ hidden: true, connected: true })
  expect(contexts[0]!.before).toContain('<b>server</b>')
  expect(target.innerHTML).toBe('<div><b>browser</b></div>')
})

it('creates an empty target when there is no server-rendered one', () => {
  const host = document.querySelector('main')!
  const target = createTarget(host)
  expect(target).toMatchObject({ tagName: 'DIV', innerHTML: '', parentElement: host })
  // The host's framework may have dropped the HTML, for example after a retry.
  const ssr = { id: 'gone', entry: '', markup: '', props: {} }
  expect(createTarget(host, ssr)).not.toBe(target)
  expect(host.children).toHaveLength(2)
})

it('puts all stylesheets before the HTML, and nothing in between', () => {
  expect(wrapMarkup('x', '<b></b>', ['a.css', 'b.css'])).toBe(
    '<link rel="stylesheet" href="a.css"><link rel="stylesheet" href="b.css"><div data-mfecp-root="x"><b></b></div>',
  )
})

it.each([
  [undefined, true],
  [true, true],
  [false, false],
])('keeps hydration when the build constant is %s: %s', async (constant, expected) => {
  vi.resetModules()
  if (constant !== undefined) vi.stubGlobal('__MFECP_HYDRATE__', constant)
  expect((await import('../src/flags.js')).HYDRATES).toBe(expected)
  vi.unstubAllGlobals()
})
