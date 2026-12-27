# @lordpluha/mfecp-vite

Exposes components of a Vite application through MFECP. A host does not need this package.

## Plain React + Vite

```ts
// vite.config.ts
import { mfecp } from '@lordpluha/mfecp-vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [
    react(),
    mfecp({
      name: 'reviews',
      version: '1.0.0',
      exposes: { ReviewCard: './src/mfecp/ReviewCard.expose.ts' },
    }),
  ],
})
```

`vite` and `vite build` now also serve the components, with the manifest at `/mfecp/manifest.json`.
Each exposed module has a default export made with `exposeReact` from `@lordpluha/mfecp-react/remote`.

## TanStack Start and other frameworks that own the client build

- `mfecpDev(options)` goes into the main config and serves the manifest in development.
- `mfecpBuild(options)` goes into a Vite config of its own. Ship its output as static files.

## CORS

The host imports modules from another origin, so the remote must allow it.

- **Development:** Vite allows `localhost` by default. For another host origin, or with Nitro, set `server.cors`.
- **Production:** send `Access-Control-Allow-Origin` for `/mfecp/*` and `/assets/*`.

## Details

- In development the plugin sets `server.origin`, so images load from the remote. It does not when
  `server.host` is set; set `server.origin` yourself then.
- The app build sets `experimental.renderBuiltUrl` for the same reason. With your own function, return
  `{ relative: true }` for `hostType: 'js'`.

Proof of concept: the API may change in any 0.x release.
