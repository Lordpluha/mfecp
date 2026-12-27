---
'@lordpluha/mfecp-vite': minor
---

Added `mfecp()`, one plugin for a plain Vite app: `vite build` now produces the application, the exposed components and the manifest together. In development, images used by a remote now load in the host page, and the first start no longer re-bundles dependencies, which caused "Invalid hook call" errors.
