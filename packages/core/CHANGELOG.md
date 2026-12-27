# @lordpluha/mfecp-core

## 0.2.0

### Minor Changes

- b0285e4: Added Vue, Svelte and Angular adapters. Remote components can now be rendered on the server: set `server` and `origin` in the Vite plugin, call `renderRemoteComponent` in the host and pass the result as `ssr`. This works for SSR, SSG and ISR pages. Added `publicUrl` for files in `public/`, and the `hosts` option for CORS in development. The framework of a remote now has a file of its own, which stays cached when only components change.

### Patch Changes

- 49cf9ec: Unmount a component only once, even if unmounting it makes the host dispose of the session again.

## 0.1.0

### Minor Changes

- 467c42a: First proof of concept. A React component exposed from a Vite or TanStack Start app can be rendered as a typed component in a Next.js App Router page or another React host. The remote is deployed on its own and may use another React version. It is rendered in the browser only.
