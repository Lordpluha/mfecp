---
'@lordpluha/mfecp-core': minor
'@lordpluha/mfecp-react': minor
'@lordpluha/mfecp-vue': minor
'@lordpluha/mfecp-svelte': minor
'@lordpluha/mfecp-angular': minor
'@lordpluha/mfecp-vite': minor
---

Added Vue, Svelte and Angular adapters. Remote components can now be rendered on the server: set `server` and `origin` in the Vite plugin, call `renderRemoteComponent` in the host and pass the result as `ssr`. This works for SSR, SSG and ISR pages. Added `publicUrl` for files in `public/`, and the `hosts` option for CORS in development. The framework of a remote now has a file of its own, which stays cached when only components change.
