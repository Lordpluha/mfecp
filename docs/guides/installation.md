# Installation

The packages are on [npmjs.com](https://www.npmjs.com/~lordpluha), from version 0.5.0. They need no token and no setup.

| Role | Packages |
| --- | --- |
| Host | the adapter of its framework |
| Remote | the adapter of its framework, plus `@lordpluha/mfecp-vite` or `@lordpluha/mfecp-webpack` as a dev dependency |
| Host with TypeScript | also `@lordpluha/mfecp-cli` as a dev dependency, to [pull contracts](contracts.md) |

| Package | Works with |
| --- | --- |
| `@lordpluha/mfecp-react` | React and React DOM 19 |
| `@lordpluha/mfecp-vue` | Vue 3.5 |
| `@lordpluha/mfecp-svelte` | Svelte 5.29 or later |
| `@lordpluha/mfecp-angular` | Angular 22, including `@angular/platform-server` |
| `@lordpluha/mfecp-vite` | Vite 8 |
| `@lordpluha/mfecp-webpack` | webpack 5 or Rspack 2 |

`@lordpluha/mfecp-core` comes with each of them.

Requirements: Node 22.12 or later for Vite 8, and an ESM project. The repository's own tests run on Node 24.

## 1. Install

A **host** needs only the adapter:

| | |
| --- | --- |
| npm | `npm install @lordpluha/mfecp-react` |
| pnpm | `pnpm add @lordpluha/mfecp-react` |
| Yarn | `yarn add @lordpluha/mfecp-react` |
| Bun | `bun add @lordpluha/mfecp-react` |

A **remote** needs the adapter from above and the Vite plugin:

| | |
| --- | --- |
| npm | `npm install -D @lordpluha/mfecp-vite` |
| pnpm | `pnpm add -D @lordpluha/mfecp-vite` |
| Yarn | `yarn add -D @lordpluha/mfecp-vite` |
| Bun | `bun add -d @lordpluha/mfecp-vite` |

Replace `react` with `vue`, `svelte` or `angular` as needed.

## 2. Add the plugin to the remote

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

[Getting started](../getting-started.md) shows the exposed file and the host. To check the installation, run
`npx vite` and open `/mfecp/manifest.json` on its address: it lists `ReviewCard`.

`pnpm test:install` in this repository installs the packages with npm, pnpm, Yarn 1, Yarn 4 (Plug'n'Play)
and Bun, then builds a remote and renders it. It covers the React, Vue, Svelte and Vite packages but not Angular, and uses
a local registry.

## A fresh release is not found

Package managers can hold back versions that were published very recently. Yarn 4 then reports that all
versions are *quarantined*. Approve this scope:

```yaml
# .yarnrc.yml
npmPreapprovedPackages: ["@lordpluha/*"]
```

```yaml
# pnpm-workspace.yaml
minimumReleaseAgeExclude: ["@lordpluha/*"]
```

## GitHub Packages instead

Every release is also on GitHub Packages, versions before 0.5.0 only there. That registry wants a token even for public
packages: a classic one with the scope `read:packages`.

```ini
# .npmrc of the project, for npm, pnpm, Yarn 1 and Bun
@lordpluha:registry=https://npm.pkg.github.com
```

```sh
npm config set //npm.pkg.github.com/:_authToken <token> --location=user
```

Yarn 2 and later reads `.yarnrc.yml` instead:

```yaml
npmScopes:
  lordpluha:
    npmRegistryServer: "https://npm.pkg.github.com"
    npmAuthToken: "${GITHUB_PACKAGES_TOKEN}"
```

**To move to npmjs.com**, delete these lines and install again. The lock file may contain addresses of the old registry.

## Troubleshooting

| Message | Cause |
| --- | --- |
| `401 Unauthorized` from `npm.pkg.github.com` | The project still uses GitHub Packages, without a valid token |
| `403 Forbidden` from `npm.pkg.github.com` | The token lacks `read:packages` |
| `404 Not Found` on `registry.npmjs.org` | A version before 0.5.0 |
