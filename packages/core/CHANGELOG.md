# @lordpluha/mfecp-core

## 0.7.0

No changes in this release.

## 0.6.0

### Minor Changes

- dad519a: `observeRemotes(listener)` reports how long each remote component took to mount and with which error it failed, for logs and metrics. All `/host` entries export it.
- a87367f: `preloadRemoteComponent(reference)` loads a remote component before its first mount, for example when the pointer reaches a button. All `/host` entries export it.

## 0.5.0

### Minor Changes

- 1a3b683: The packages are on npmjs.com too. Installing from there needs no token. If your project maps `@lordpluha` to GitHub Packages in `.npmrc`, delete that line.

## 0.4.1

### Patch Changes

- 0804192: The packages are public. Installing them from GitHub Packages still needs a token.

## 0.4.0

### Minor Changes

- 9c42c60: Hosts and render endpoints can support more than one protocol version, and hosts answer in the version of the remote. The next protocol version will therefore not need a simultaneous deployment. The list is exported as `SUPPORTED_PROTOCOLS`.

## 0.3.0

### Minor Changes

- 1bc08b8: Remotes now publish the types of their contracts. The new package `@lordpluha/mfecp-cli` writes them into a host (`mfecp pull`) and finds incompatible changes (`mfecp check`). A component can have a contract number; a host written for another one gets `CONTRACT_MISMATCH`. `createRemoteComponent` and `renderRemoteComponent` infer the contract from a pulled reference.

## 0.2.0

### Minor Changes

- b0285e4: Added Vue, Svelte and Angular adapters. Remote components can now be rendered on the server: set `server` and `origin` in the Vite plugin, call `renderRemoteComponent` in the host and pass the result as `ssr`. This works for SSR, SSG and ISR pages. Added `publicUrl` for files in `public/`, and the `hosts` option for CORS in development. The framework of a remote now has a file of its own, which stays cached when only components change.

### Patch Changes

- 49cf9ec: Unmount a component only once, even if unmounting it makes the host dispose of the session again.

## 0.1.0

### Minor Changes

- 467c42a: First proof of concept. A React component exposed from a Vite or TanStack Start app can be rendered as a typed component in a Next.js App Router page or another React host. The remote is deployed on its own and may use another React version. It is rendered in the browser only.
