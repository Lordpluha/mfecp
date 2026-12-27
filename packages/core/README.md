# @lordpluha/mfecp-core

The MFECP component contract, remote loader, mount session and render endpoint. It has no framework and no
dependencies. Applications use an adapter instead, such as `@lordpluha/mfecp-react`; use this package to write
an adapter for another framework.

```sh
npm install @lordpluha/mfecp-core
```

The packages are on GitHub Packages, which needs a one-time setup and a token: [Installation](https://github.com/Lordpluha/mfecp/blob/develop/docs/guides/installation.md).

| Export | Purpose |
| --- | --- |
| `loadRemoteComponent`, `loadManifest` | Load and check a remote |
| `createSession`, `createTarget` | Drive one mount, with all ordering rules |
| `splitProps`, `shallowEqual`, `createHandlers` | Shared parts of adapters |
| `/server`: `renderRemoteComponent`, `createRenderHandler` | Server rendering, for hosts and remotes |

[Protocol draft](https://github.com/Lordpluha/mfecp/blob/develop/spec/draft-0.md) · [API reference](https://github.com/Lordpluha/mfecp/blob/develop/docs/reference.md)

Proof of concept: the API may change in any 0.x release.
