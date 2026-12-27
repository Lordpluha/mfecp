# @lordpluha/mfecp-vite

Vite plugin for MFECP remotes: serves exposed components in development and builds them with a manifest.
A host does not need it. Requires Vite 8.

## Install

```sh
npm install @lordpluha/mfecp-vue # or mfecp-react, mfecp-svelte, mfecp-angular
npm install -D @lordpluha/mfecp-vite
```

The packages are on GitHub Packages, which needs a one-time setup and a token: [Installation](https://github.com/Lordpluha/mfecp/blob/develop/docs/guides/installation.md).

## Configure

```ts
// vite.config.ts
import { mfecp } from '@lordpluha/mfecp-vite'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [
    vue(), // or the plugin of React, Svelte or Angular
    mfecp({
      name: 'reviews',
      version: '1.0.0',
      exposes: { ReviewCard: './src/mfecp/ReviewCard.expose.ts' },
    }),
  ],
})
```

`vite` and `vite build` now also deliver the components, with the manifest at `/mfecp/manifest.json`.

The exposed file is described in [Getting started](https://github.com/Lordpluha/mfecp/blob/develop/docs/getting-started.md).

- Frameworks that own the client build, such as TanStack Start: use `mfecpDev` and `mfecpBuild`,
  [as described here](https://github.com/Lordpluha/mfecp/blob/develop/docs/guides/frameworks.md#remotes-without-a-plain-vite-client-build).
- `publicUrl` from `virtual:mfecp-assets`: [images and static files](https://github.com/Lordpluha/mfecp/blob/develop/docs/guides/assets.md).
- `server` and `origin`: [server rendering](https://github.com/Lordpluha/mfecp/blob/develop/docs/guides/ssr.md).
- `hosts` and production headers: [CORS and deployment](https://github.com/Lordpluha/mfecp/blob/develop/docs/guides/cors.md).
- [All options](https://github.com/Lordpluha/mfecp/blob/develop/docs/reference.md#lordpluhamfecp-vite)

Proof of concept: the API may change in any 0.x release.
