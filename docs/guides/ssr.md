# Server rendering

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

See [`examples/frameworks/serve`](../../examples/frameworks/serve/index.ts) for a complete Node server.

**TanStack Start** and other frameworks with server routes:

```ts
// src/routes/api.mfecp.$name.ts
import { handler } from 'virtual:mfecp-server'

export const Route = createFileRoute('/api/mfecp/$name')({
  server: { handlers: { POST: ({ request }) => handler(request) } },
})
```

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
  await connection() // render per request, not at build time
  const ssr = await renderRemoteComponent(reviewCard, { product: 'Turntable' })
  return <Shop ssr={ssr} /> // a Client Component with <ReviewCard product="Turntable" ssr={ssr} />
}
```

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
[`host-angular`](../../examples/ssr/host-angular/src/app/app.ts).

Complete hosts for all five: [`examples/ssr`](../../examples/ssr).

### Options

`renderRemoteComponent(reference, props, { timeoutMs, headers, onError })`

- `timeoutMs`, default 2000: the page waits this long at most.
- `headers`: sent to the remote. Cookies of the visitor are **not** forwarded; pass on only what the remote needs.
- `onError`, default `console.error`. The function itself never rejects and returns `undefined` on failure.

## What to expect

- **Angular remotes are replaced, not hydrated.** Angular hydrates only what it bootstrapped itself. The
  server's HTML stays visible until the browser version is ready, then they are swapped.
- **An Angular host** inserts the HTML again when it starts in the browser. It looks the same, but the
  elements are new ones.
- **Clicks before hydration are lost.** They are not replayed.
- **In development, the first render can time out** on a slow machine, because Vite compiles on demand. The page then
  uses the fallback, and a reload helps. Raise `timeoutMs` in development if it happens often.
- **In development, styles arrive late.** Vite delivers CSS through JavaScript, so the first paint is unstyled.
  In production the stylesheets are part of the HTML.
- **The remote's output must match between server and browser**, as in any SSR app: no dates or random values
  during render.
- **Props travel as JSON.** Dates become strings; functions disappear.
- **Manifests are cached for 10 seconds** on the host's server, so a new deployment shows up shortly.
