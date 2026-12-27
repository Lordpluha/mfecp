# @lordpluha/mfecp-vite

- `mfecpBuild(options)` builds exposed components and `manifest.json`. Use it in a Vite config of its own.
- `mfecpDev(options)` serves the same manifest from the app's dev server, with HMR.

`options` is `{ name, version, exposes: { ComponentName: './path/to/entry.ts' } }`.
The remote must allow the host's origin through CORS, in development (`server.cors`) and in production.

Proof of concept: the API may change in any 0.x release.
