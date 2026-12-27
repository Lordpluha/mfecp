# MFECP: Microfrontend Contract Protocol

**Any framework. One contract.** MFECP lets a page render a component that another team builds and deploys
separately, in whatever framework they use, as if it were a local, typed component.

```tsx
// The host, here in React. The remote is a Vue app on another server.
<ReviewCard product="Turntable" onRate={({ stars }) => save(stars)} fallback={<Skeleton />} />
```

> **Status: proof of concept.** Packages are private and every API may change.

## How it works

1. The remote publishes a JSON manifest and one browser ES module per component.
2. The host reads the manifest, checks the protocol version and loads the module with a native `import()`.
3. The module mounts its own framework root. Props go in, events come out, failures stay inside.

The host needs no bundler plugin and does not share a framework copy with the remote. Both can be
deployed, upgraded and rolled back on their own.

The remote also publishes the types of its contract. `mfecp pull` brings them into the host, and `mfecp check` finds
incompatible changes before a deployment.

## What works

Each cell is covered by browser tests: production builds in Chromium, Firefox and WebKit, development mode in Chromium.

| | Host | Remote | Server-rendered as a remote |
| --- | --- | --- | --- |
| React 19 | yes | yes | yes, hydrated |
| Vue 3.5 | yes | yes | yes, hydrated |
| Svelte 5 | yes | yes | yes, hydrated |
| Angular 22 | yes | yes | yes, replaced in the browser after loading |

Rendering modes mix freely. A remote that is a client-side app can be in the server's HTML of the host, and a
server-rendered remote works in a client-side host.

| Host mode | Tested in |
| --- | --- |
| CSR | React, Vue, Svelte, Angular |
| SSR | Next.js, TanStack Start, SvelteKit, Nuxt, Angular SSR |
| SSG | the same five |
| ISR | Next.js, Nuxt |

Each was tested with six remotes: React, Vue, Svelte and Angular on Vite, TanStack Start (SSR), and Next.js (ISR,
without server rendering for hosts). See the [examples](examples).

## Install

The packages are in a private registry, GitHub Packages. Once per project, add this line to `.npmrc`:

```ini
@lordpluha:registry=https://npm.pkg.github.com
```

Once per machine, save a classic GitHub token with the `read:packages` scope:

```sh
npm config set //npm.pkg.github.com/:_authToken <token> --location=user
```

Then install the adapter of your framework: `react`, `vue`, `svelte` or `angular`.

```sh
# A host: only the adapter
npm install @lordpluha/mfecp-react

# A remote: the adapter and the Vite plugin
npm install @lordpluha/mfecp-react
npm install -D @lordpluha/mfecp-vite
```

pnpm, Yarn and Bun work too. Yarn 2 and later need another configuration file. See
[Installation](docs/guides/installation.md) for that, for CI and for error messages, then continue with
[Getting started](docs/getting-started.md).

## Start here

| I want to | Read |
| --- | --- |
| Build a first remote and host | [Getting started](docs/getting-started.md) |
| Install with pnpm, Yarn or Bun, or in CI | [Installation](docs/guides/installation.md) |
| See the code for my framework | [Frameworks](docs/guides/frameworks.md) |
| Share a contract and check compatibility | [Contracts](docs/guides/contracts.md) |
| Render remotes on the server: SSR, SSG, ISR | [Server rendering](docs/guides/ssr.md) |
| Use images, fonts and files from `public/` | [Images and static files](docs/guides/assets.md) |
| Configure CORS, caching and CSP | [CORS and deployment](docs/guides/cors.md) |
| Keep downloads small | [Size](docs/guides/size.md) |
| Look up an option or an error code | [API reference](docs/reference.md) |
| Understand or implement the protocol | [Protocol draft](spec/draft-0.md), [decisions](docs/adr), [prior art](docs/research/prior-art.md) |
| Run the examples | [Examples](examples) |
| Work on this repository | [Contributing](CONTRIBUTING.md), [releasing](docs/releasing.md) |

## Packages

| Package | Role |
| --- | --- |
| [`@lordpluha/mfecp-react`](packages/react) | React adapter |
| [`@lordpluha/mfecp-vue`](packages/vue) | Vue adapter |
| [`@lordpluha/mfecp-svelte`](packages/svelte) | Svelte adapter |
| [`@lordpluha/mfecp-angular`](packages/angular) | Angular adapter |
| [`@lordpluha/mfecp-vite`](packages/vite) | Vite plugin that builds and serves the components of a remote |
| [`@lordpluha/mfecp-cli`](packages/cli) | Pulls the contracts of a remote and finds incompatible changes |
| [`@lordpluha/mfecp-core`](packages/core) | Contract types, loader, mount session, render endpoint. No framework |

## Limits to know first

- **It is not a sandbox.** A remote runs with all rights of the page. Load only remotes you trust.
- **Each remote brings its framework.** Two React remotes load React twice, see [Size](docs/guides/size.md).
- **No children, slots or context across the boundary.** Only props and events.
- **Props are not validated at runtime.** `mfecp check` compares the types before a deployment.
- **Styles are not isolated** beyond what CSS Modules or scoped styles do.

## License

[Apache-2.0](LICENSE). Copyright 2026 Vladyslav Tesliuk.
