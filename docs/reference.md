# API reference

## Contract

```ts
interface Contract {
  props: object // plain data
  events: object // name -> payload
}
```

An event `addToCart` becomes the handler `onAddToCart`. A function-valued prop named `on` plus a capital letter is
therefore always taken for an event handler. The names `ssr`, `fallback` and `errorFallback` are reserved.

## Hosts: `@lordpluha/mfecp-<framework>/host`

### `createRemoteComponent<C>(reference, options?)`

| Parameter | Meaning |
| --- | --- |
| `reference.manifest` | Absolute URL of the manifest |
| `reference.name` | Component name in the manifest |
| `reference.contract` | Contract number the host was written for. Without it any is accepted |
| `options.timeoutMs` | Budget for loading and mounting. Default 10000 |
| `options.importModule` | Replaces the native `import()`, for tests and custom loaders |

`mfecp pull` writes such references, and then `C` is inferred. See [Contracts](guides/contracts.md).

Besides the contract's props and handlers, the component accepts:

| | React | Vue | Svelte | Angular |
| --- | --- | --- | --- | --- |
| Loading | `fallback` | slot `fallback` | snippet `fallback` | `<ng-template #fallback>` |
| Failure, with `error` and `retry` | `errorFallback` | slot `errorFallback` | snippet `errorFallback` | `<ng-template #errorFallback>` |
| Server-rendered HTML | `ssr` | `ssr` | `ssr` | `[ssr]` |

### `preloadRemoteComponent(reference, options?)`

Loads the manifest, the module and the stylesheets before the first mount, for example when the pointer reaches the
button that shows the component. Pass what you pass to `createRemoteComponent`. A failure stays silent: the mount tries
again and shows it. On a server it does nothing.

### `observeRemotes(listener)`

Tells `listener` about every mount on the page: when the component is there, and when it fails. One call covers all remotes:

```ts
import { observeRemotes } from '@lordpluha/mfecp-react/host'

observeRemotes(({ reference, durationMs, mounted, error }) => {
  if (error) logError(error, { remote: reference.manifest, component: reference.name, code: error.code, mounted })
  else sendMetric('remote_mount_ms', durationMs, { component: reference.name })
})
```

| Field | Meaning |
| --- | --- |
| `reference` | What was passed to `createRemoteComponent` |
| `durationMs` | Time since the mount started, loading included |
| `mounted` | Whether the component was on the page. `true` with an `error` means that it failed later |
| `error` | `MfecpError` with a `code`. Missing after a successful mount |

It returns a function that stops the observation. Mounts that the host removes before they finish are not reported.
Failures of server rendering go to `onError` of `renderRemoteComponent`.

## Host servers: `@lordpluha/mfecp-<framework>/server`

### `renderRemoteComponent<C>(reference, props, options?)`

Resolves to a `ServerRendered` object for the `ssr` prop, or to `undefined`. Options: `timeoutMs` (2000),
`headers`, `onError` (`console.error`). See [Server rendering](guides/ssr.md).

## Remotes: `@lordpluha/mfecp-<framework>/remote`

`exposeReact`, `exposeVue`, `exposeSvelte` and `exposeAngular` take a component and:

| Option | Meaning |
| --- | --- |
| `name` | Component name, for error messages |
| `events` | `{ eventName: true }` for every event. TypeScript reports missing and unknown names |
| `setup(app)` | Vue only: install plugins |
| `providers` | Angular only |

## Remote servers: `@lordpluha/mfecp-<framework>/server`

`createRenderHandler({ Name: exposed })` returns `(request: Request) => Promise<Response>`.
With the Vite plugin, use the ready-made `handler` from `virtual:mfecp-server`.

## `@lordpluha/mfecp-vite`

| Export | Use |
| --- | --- |
| `mfecp(options)` | A plain Vite app: development and build |
| `mfecpDev(options)` | Main config of a framework that owns the client build |
| `mfecpBuild(options)` | Separate config that builds only the exposed components |

| Option | Meaning |
| --- | --- |
| `name`, `version` | Written to the manifest |
| `exposes` | `{ Name: './path/to/module' }`. The default export must come from an `expose…` function. With a contract number: `{ Name: { entry, contract: 2 } }` |
| `types` | Publish the contracts' types. Default `true`. See [Contracts](guides/contracts.md) |
| `hosts` | Extra origins allowed by the dev and preview servers. See [CORS](guides/cors.md) |
| `server` | Path of the render endpoint. Turns on server rendering |
| `origin` | Public origin of the remote. Builds with `server` require it |
| `base` | `mfecpBuild` only: public base path of the app. Default `/` |

| Virtual module | Exports |
| --- | --- |
| `virtual:mfecp-assets` | `publicUrl(path)`. See [Images and static files](guides/assets.md) |
| `virtual:mfecp-server` | `handler`, also as default |

The plugin sets `server.origin`, `server.cors` and `optimizeDeps.entries` in development, and
`experimental.renderBuiltUrl`, `output.codeSplitting` and the constant `__MFECP_HYDRATE__` in builds. Your own values are kept.

## `@lordpluha/mfecp-webpack`

`new MfecpPlugin(options)` for webpack 5 and Rspack 2, in a configuration of its own. The options are those of the
Vite plugin without `hosts`; `base` applies always. With `target: 'node'` it builds `server.js`, which exports `handler`.
`@lordpluha/mfecp-webpack/assets` exports `publicUrl(path)`. See [webpack and Rspack](guides/webpack.md).

## `@lordpluha/mfecp-cli`

| Command | Use |
| --- | --- |
| `mfecp pull <manifest> --out <file.ts>` | Writes contracts and references of a remote |
| `mfecp check <used> <offered>` | Exits with 1 if a host written for `used` would break with `offered` |

A manifest is a URL or a path. `check` also takes files written by `pull`. The functions `pull`, `check` and
`describeExposed` can be imported.

## Error codes

A failure reaches the host once, as an `MfecpError` with `code` and `cause`.

| Code | Meaning | Look at |
| --- | --- | --- |
| `MANIFEST_UNAVAILABLE` | The manifest cannot be loaded | URL, server, [CORS](guides/cors.md#checking-it) |
| `MANIFEST_INVALID` | It has the wrong shape | Whether the URL returns an HTML page |
| `PROTOCOL_UNSUPPORTED` | Host and remote use different protocol versions | Package versions on both sides |
| `COMPONENT_UNKNOWN` | The manifest does not list the component | `exposes` and `name` |
| `CONTRACT_MISMATCH` | The remote offers another contract number than the host was written for | [Contracts](guides/contracts.md) |
| `ORIGIN_REFUSED` | A file is on another origin than the manifest | `base` of the remote |
| `ENTRY_UNAVAILABLE` | A module or stylesheet cannot be loaded | CORS, or files removed by a deployment |
| `ENTRY_INVALID` | The module has no valid default export | The exposed module |
| `TIMEOUT` | Not mounted within `timeoutMs` | Network, slow start |
| `REMOTE_FAILED` | The component threw while mounting, rendering or updating | `error.cause` |
| `RENDER_FAILED` | Server rendering failed. Only passed to `onError` | Log of the remote's server |

An error in an event handler inside the remote is logged and does not remove the component.
