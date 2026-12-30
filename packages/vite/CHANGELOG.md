# @lordpluha/mfecp-vite

## 0.7.0

### Patch Changes

- @lordpluha/mfecp-cli@0.7.0
  - @lordpluha/mfecp-core@0.7.0

## 0.6.0

### Patch Changes

- Updated dependencies [dad519a]
- Updated dependencies [a87367f]
  - @lordpluha/mfecp-core@0.6.0
  - @lordpluha/mfecp-cli@0.6.0

## 0.5.0

### Minor Changes

- a5796e6: New package `@lordpluha/mfecp-webpack`: a plugin for webpack 5 and Rspack 2 that builds the exposed components, their
  manifest and types, and the handler of the render endpoint.
  
  `mfecpBuild` can build the handler of the render endpoint too, with `vite build --ssr virtual:mfecp-server`. Next.js
  remotes use it to render on the server.

### Patch Changes

- Updated dependencies [1a3b683]
  - @lordpluha/mfecp-core@0.5.0
  - @lordpluha/mfecp-cli@0.5.0

## 0.4.1

### Patch Changes

- 0804192: The packages are public. Installing them from GitHub Packages still needs a token.
- Updated dependencies [0804192]
  - @lordpluha/mfecp-core@0.4.1
  - @lordpluha/mfecp-cli@0.4.1

## 0.4.0

### Patch Changes

- Updated dependencies [891c9a6]
- Updated dependencies [9c42c60]
  - @lordpluha/mfecp-cli@0.4.0
  - @lordpluha/mfecp-core@0.4.0

## 0.3.0

### Minor Changes

- 1bc08b8: Remotes now publish the types of their contracts. The new package `@lordpluha/mfecp-cli` writes them into a host (`mfecp pull`) and finds incompatible changes (`mfecp check`). A component can have a contract number; a host written for another one gets `CONTRACT_MISMATCH`. `createRemoteComponent` and `renderRemoteComponent` infer the contract from a pulled reference.

### Patch Changes

- Updated dependencies [1bc08b8]
  - @lordpluha/mfecp-cli@0.3.0
  - @lordpluha/mfecp-core@0.3.0

## 0.2.0

### Minor Changes

- b0285e4: Added Vue, Svelte and Angular adapters. Remote components can now be rendered on the server: set `server` and `origin` in the Vite plugin, call `renderRemoteComponent` in the host and pass the result as `ssr`. This works for SSR, SSG and ISR pages. Added `publicUrl` for files in `public/`, and the `hosts` option for CORS in development. The framework of a remote now has a file of its own, which stays cached when only components change.
- 6fbf82a: Added `mfecp()`, one plugin for a plain Vite app: `vite build` now produces the application, the exposed components and the manifest together. In development, images used by a remote now load in the host page, and the first start no longer re-bundles dependencies, which caused "Invalid hook call" errors.

### Patch Changes

- Updated dependencies [b0285e4]
- Updated dependencies [49cf9ec]
  - @lordpluha/mfecp-core@0.2.0

## 0.1.0

### Minor Changes

- 467c42a: First proof of concept. A React component exposed from a Vite or TanStack Start app can be rendered as a typed component in a Next.js App Router page or another React host. The remote is deployed on its own and may use another React version. It is rendered in the browser only.

### Patch Changes

- Updated dependencies [467c42a]
  - @lordpluha/mfecp-core@0.1.0
