# @lordpluha/mfecp-angular

## 0.2.0

### Minor Changes

- b0285e4: Added Vue, Svelte and Angular adapters. Remote components can now be rendered on the server: set `server` and `origin` in the Vite plugin, call `renderRemoteComponent` in the host and pass the result as `ssr`. This works for SSR, SSG and ISR pages. Added `publicUrl` for files in `public/`, and the `hosts` option for CORS in development. The framework of a remote now has a file of its own, which stays cached when only components change.

### Patch Changes

- Updated dependencies [b0285e4]
- Updated dependencies [49cf9ec]
  - @lordpluha/mfecp-core@0.2.0
