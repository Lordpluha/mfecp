# @lordpluha/mfecp-angular

## 0.7.0

### Minor Changes

- 823ad1c: Angular remotes take over the HTML of their server instead of replacing it, so focus and typed text stay. What `HttpClient` has loaded on the server is not requested again. If the HTML cannot be hydrated, the component is rendered anew. Remotes with a `server` option grow by 13 KB (gzip), others do not change.

### Patch Changes

- @lordpluha/mfecp-core@0.7.0

## 0.6.0

### Minor Changes

- dad519a: `observeRemotes(listener)` reports how long each remote component took to mount and with which error it failed, for logs and metrics. All `/host` entries export it.
- a87367f: `preloadRemoteComponent(reference)` loads a remote component before its first mount, for example when the pointer reaches a button. All `/host` entries export it.

### Patch Changes

- Updated dependencies [dad519a]
- Updated dependencies [a87367f]
  - @lordpluha/mfecp-core@0.6.0

## 0.5.0

### Patch Changes

- Updated dependencies [1a3b683]
  - @lordpluha/mfecp-core@0.5.0

## 0.4.1

### Patch Changes

- 7a0e747: The server build reads the finished component from the DOM instead of cutting it out of the page's HTML with regular expressions. The result is the same.
- 0804192: The packages are public. Installing them from GitHub Packages still needs a token.
- Updated dependencies [0804192]
  - @lordpluha/mfecp-core@0.4.1

## 0.4.0

### Patch Changes

- Updated dependencies [9c42c60]
  - @lordpluha/mfecp-core@0.4.0

## 0.3.0

### Minor Changes

- 1bc08b8: Remotes now publish the types of their contracts. The new package `@lordpluha/mfecp-cli` writes them into a host (`mfecp pull`) and finds incompatible changes (`mfecp check`). A component can have a contract number; a host written for another one gets `CONTRACT_MISMATCH`. `createRemoteComponent` and `renderRemoteComponent` infer the contract from a pulled reference.

### Patch Changes

- Updated dependencies [1bc08b8]
  - @lordpluha/mfecp-core@0.3.0

## 0.2.0

### Minor Changes

- b0285e4: Added Vue, Svelte and Angular adapters. Remote components can now be rendered on the server: set `server` and `origin` in the Vite plugin, call `renderRemoteComponent` in the host and pass the result as `ssr`. This works for SSR, SSG and ISR pages. Added `publicUrl` for files in `public/`, and the `hosts` option for CORS in development. The framework of a remote now has a file of its own, which stays cached when only components change.

### Patch Changes

- Updated dependencies [b0285e4]
- Updated dependencies [49cf9ec]
  - @lordpluha/mfecp-core@0.2.0
