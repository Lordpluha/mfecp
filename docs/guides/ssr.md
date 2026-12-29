# Server rendering: SSR, SSG and ISR

Without any setup, a server-rendered host page contains your `fallback`, and the remote appears once
JavaScript has loaded. This guide puts the remote's own HTML into the page instead.

## How it works

```text
browser ──▶ host server ──POST props──▶ remote server
                 ◀────────HTML─────────
browser ◀── page with the remote's HTML
browser ──▶ loads the remote's module and hydrates that HTML
```

The host never runs the remote's code on its server. If the remote's server is down, slow or returns an
error, the page is sent with the `fallback` and the component renders in the browser.

## Remote

Add two options:

```ts
mfecp({
  name: 'reviews',
  version: '1.0.0',
  exposes: { ReviewCard: './src/mfecp/ReviewCard.expose.ts' },
  server: '/api/mfecp',
  origin: 'https://reviews.example.com', // the public origin, for image URLs in the HTML
})
```

`vite dev` now answers at `/api/mfecp/ReviewCard`. For production, `virtual:mfecp-server` exports `handler`,
a function from a Fetch API `Request` to a `Response`.

**Plain Vite app.** Build the handler, then call it from your server:

```sh
vite build && vite build --ssr virtual:mfecp-server --outDir dist-server
```

See [`examples/serve`](../../examples/serve/index.ts) for a complete Node server.

**TanStack Start** and other frameworks with server routes:

```ts
// src/routes/api.mfecp.$name.ts
import { handler } from 'virtual:mfecp-server'

export const Route = createFileRoute('/api/mfecp/$name')({
  server: { handlers: { POST: ({ request }) => handler(request) } },
})
```

**Next.js**: see [Next.js remotes](frameworks.md#nextjs). **webpack and Rspack**: see [their guide](webpack.md#server-rendering).

**Angular** remotes also need `@angular/platform-server`, and Vite has to process Angular's libraries:

```ts
ssr: { noExternal: [/^@angular\//, /mfecp-angular/] }
```

Add `"types": ["@lordpluha/mfecp-vite/client"]` to the tsconfig for the types of `virtual:` modules.

The endpoint is public. Treat props as untrusted input, and limit body size and rate as for any other route.
It needs no CORS, because only servers call it.

## Host

On the server, call `renderRemoteComponent` with the same props as the first render. Pass its result to the
component as `ssr`. It is plain JSON, so each framework can hand it to the browser in its own way.

**Next.js** (App Router)

```tsx
import { renderRemoteComponent } from '@lordpluha/mfecp-react/server'

export default async function Page() {
  const ssr = await renderRemoteComponent(reviewCard, { product: 'Turntable' })
  return <Shop ssr={ssr} /> // a Client Component with <ReviewCard product="Turntable" ssr={ssr} />
}
```

This page is static unless it reads the request, see [below](#static-pages-ssg-and-isr).

Keep the `reviewCard` reference (`{ manifest, name }`) in a module without `'use client'`, since both sides use it.

**TanStack Start**

```ts
const renderCard = createServerFn().handler(() => renderRemoteComponent(reviewCard, props))
export const Route = createFileRoute('/')({ loader: async () => ({ ssr: await renderCard() }) })
```

**SvelteKit**

```ts
// +page.server.ts
import { renderRemoteComponent } from '@lordpluha/mfecp-svelte/server'
export const load = async () => ({ ssr: await renderRemoteComponent(reviewCard, props) })
```

**Nuxt**

```ts
import { renderRemoteComponent } from '@lordpluha/mfecp-vue/server'
const ssr = useState('review-card', () => shallowRef())
if (import.meta.server) ssr.value = await renderRemoteComponent(reviewCard, props)
```

**Angular SSR**: render inside `PendingTasks` and pass the result through `TransferState`, as in
[`hosts/angular-ssr`](../../examples/hosts/angular-ssr/src/app/shop.ts).

Complete hosts for all five: [`examples/hosts`](../../examples/hosts).

### Options

`renderRemoteComponent(reference, props, { timeoutMs, headers, onError })`

- `timeoutMs`, default 2000: the page waits this long at most.
- `headers`: sent to the remote. Cookies of the visitor are **not** forwarded; pass on only what the remote needs.
- `onError`, default `console.error`. On failure the function returns `undefined`. It rejects only if
  `onError` throws.

## Static pages: SSG and ISR

The same call works in pages that are rendered during the build or renewed in the background:

| | SSR | SSG | ISR |
| --- | --- | --- | --- |
| Next.js | read `searchParams`, or `await connection()` | default | `export const revalidate = 60` |
| Nuxt | default | `nitro.prerender.routes` | `routeRules: { '/shop': { swr: 60 } }` |
| SvelteKit | default | `export const prerender = true` | CDN cache |
| TanStack Start with Nitro | default | `nitro({ prerender: { routes } })` | CDN cache |
| Angular SSR | `RenderMode.Server` | `RenderMode.Prerender` | CDN cache |

With TanStack Start and Nitro 3, use Nitro's `prerender` and not the one of Start: Nitro's server did not serve
the files that Start had written.

**The remote must be running during the build.** Otherwise the page is built with the `fallback` for good. Throw
in `onError` to fail the build instead. In ISR, Next.js then keeps serving the last good page:

```ts
await renderRemoteComponent(reviewCard, props, { onError: (error) => { throw error } })
```

**A static page may be older than the remote.** It contains HTML of the version that was deployed during the
build. If the browser then loads another version, the host replaces the HTML instead of hydrating it. Visitors
see the old content for a moment. Keep old stylesheets on the remote, or that content is unstyled, and rebuild
the host, or use ISR, when a remote changes in a visible way.

## Data of an Angular remote

Data that the component loads with `HttpClient` on the server is part of the HTML, and the browser does not request it
again. Add the client where the component is exposed:

```ts
import { provideHttpClient, withFetch } from '@angular/common/http'

export default exposeAngular<QuestionsContract>(Questions, {
  name: 'Questions',
  events: { ask: true },
  providers: [provideHttpClient(withFetch())],
})
```

- Use absolute URLs, such as `publicUrl('data/questions.json')`. The browser runs the component on the page of the host.
- Angular decides which responses it keeps. It leaves out those with `Cache-Control: no-cache`, `no-store` or `private`,
  those that set cookies, and requests with credentials. The browser requests them again.
- Everything in `TransferState` is readable in the page. Keep secrets out of it.
- After the first render `HttpClient` asks the API again.

Complete code: [`questions.ts`](../../examples/remotes/angular/src/mfecp/questions.ts). Angular's router, its i18n, `@defer`
with hydration triggers and component libraries have not been tested with hydration.

## What to expect

- **An Angular remote that cannot be hydrated is rendered anew**, for example because comments were removed from the HTML
  on its way. The console has a warning with the reason.
- **An Angular host** inserts the HTML again when it starts in the browser. It looks the same, but the
  elements are new ones.
- **Clicks before hydration are lost.** They are not replayed.
- **In development, the first render can time out** on a slow machine, because Vite compiles on demand. The page then
  uses the fallback, and a reload helps. Raise `timeoutMs` in development if it happens often.
- **In development, the first load after adding a dependency to a remote can fail once.** Vite bundles its dependencies
  again while the page is loading, and two copies of the framework meet. Reload the page.
- **In development, styles arrive late.** Vite delivers CSS through JavaScript, so the first paint is unstyled.
  In production the stylesheets are part of the HTML.
- **The remote's output must match between server and browser**, as in any SSR app: no dates or random values
  during render.
- **Props travel as JSON.** Dates become strings; functions disappear.
- **Manifests are cached for 10 seconds** on the host's server, so a new deployment shows up shortly.
