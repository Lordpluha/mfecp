---
'@lordpluha/mfecp-webpack': minor
'@lordpluha/mfecp-vite': minor
---

New package `@lordpluha/mfecp-webpack`: a plugin for webpack 5 and Rspack 2 that builds the exposed components, their
manifest and types, and the handler of the render endpoint.

`mfecpBuild` can build the handler of the render endpoint too, with `vite build --ssr virtual:mfecp-server`. Next.js
remotes use it to render on the server.
