# @lordpluha/mfecp-react

React adapter for MFECP: use components of independently deployed microfrontends, and expose your own.
The other side can use React, Vue, Svelte or Angular. Requires React 19.

## Install

```sh
npm install @lordpluha/mfecp-react
npm install -D @lordpluha/mfecp-vite # only in remotes
```

The packages are on GitHub Packages, which needs a one-time setup and a token: [Installation](https://github.com/Lordpluha/mfecp/blob/develop/docs/guides/installation.md).

## Expose a component

```ts
import { exposeReact } from '@lordpluha/mfecp-react/remote'

export default exposeReact<CardContract>(Card, { name: 'Card', events: { rate: true } })
```

Build it with [`@lordpluha/mfecp-vite`](https://github.com/Lordpluha/mfecp/blob/develop/docs/reference.md#lordpluhamfecp-vite).

## Use a remote component

```tsx
import { createRemoteComponent } from '@lordpluha/mfecp-react/host'

const Card = createRemoteComponent<CardContract>({ manifest: 'https://reviews.example.com/mfecp/manifest.json', name: 'Card' })

<Card product="Turntable" onRate={({ stars }) => save(stars)} fallback={<Spinner />} />
```

## Entry points

| Import | For |
| --- | --- |
| `/host` | Hosts, in the browser and during server rendering |
| `/remote` | Remotes. Resolves to a different build in browsers and on servers |
| `/server` | `renderRemoteComponent` for host servers, `createRenderHandler` for remote servers |

## Documentation

[Getting started](https://github.com/Lordpluha/mfecp/blob/develop/docs/getting-started.md) · [React guide](https://github.com/Lordpluha/mfecp/blob/develop/docs/guides/frameworks.md#react) ·
[Server rendering](https://github.com/Lordpluha/mfecp/blob/develop/docs/guides/ssr.md) · [CORS](https://github.com/Lordpluha/mfecp/blob/develop/docs/guides/cors.md) · [API reference](https://github.com/Lordpluha/mfecp/blob/develop/docs/reference.md)

Proof of concept: the API may change in any 0.x release.
