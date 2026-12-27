# PoC: a TanStack Start component inside Next.js

`remote-tanstack` (TanStack Start, Vite, React 19.2.9) exposes `ProductCard`. `host-next`
(Next.js 16.5.3, App Router) renders it as an ordinary typed React component.
They share only the types in `remote-tanstack/src/mfecp/contract.ts`.

## Run

```sh
pnpm install
pnpm poc:dev                  # host: http://localhost:4100, remote: http://localhost:4101
pnpm build && pnpm poc:start  # the same in production mode
```

Tests: `pnpm test` (core), `pnpm e2e` (needs `pnpm build` first), `pnpm e2e:dev`.
The first e2e run needs `pnpm --filter @poc/e2e exec playwright install chromium`.

## How it works

1. `mfecpBuild` builds the exposed module into `public/mfecp`, with `manifest.json` next to it.
   This is a Vite build of its own; the TanStack Start build then ships the result as static files.
2. The host calls `createRemoteComponent({ manifest, name })` in a Client Component.
3. In the browser, the host reads the manifest, checks the protocol version and runs a native
   `import()` of the entry. Next.js does not bundle it, so it needs no Next.js plugin or config.
4. The remote mounts its own React root. Props go in through `update`, events come out through `emit`.

In development the manifest points at Vite source modules, so an edit in the remote reaches the
Next.js page through HMR and keeps component state.

## Limits

- **No SSR of the remote.** The server renders `fallback`.
- **The remote brings its own React**: 190 KB of JavaScript, 59 KB gzipped, for this small card.
  Nitro serves it uncompressed here; compress at the CDN or proxy.
- **No children, React context or TanStack Router context** cross the boundary. A `<Link>` inside an
  exposed component has no router.
- **`createServerFn` is not available in exposed modules**: they are built without the Start plugin.
  Use a server route with an absolute URL and CORS, as `/api/stock/$sku` does.
- **No CSS isolation** beyond CSS Modules. Stylesheets stay on the page after unmount.
- **Types come from the workspace.** Separate repositories need a published contract package.
- **Prop values are not validated at runtime**, only the manifest and the shape of the entry.
- **A redeploy deletes the previous build's files.** A page that already read the old manifest but has
  not imported the entry yet gets `ENTRY_UNAVAILABLE`. Keep old `assets/` for a while in production.
- **`cors: true` allows every origin.** Restrict it to the hosts in production.
