# MFECP: Microfrontend Contract Protocol

**Change a component that another team deploys, without breaking the pages that use it.**

A remote component is deployed on its own, so it can change under a running host. MFECP is a contract between the two:
typed props and events, a check for incompatible changes before a deployment, and defined behaviour when something
fails. It works across frameworks: *any framework, one contract.*

```sh
$ npx mfecp check https://reviews.example.com/mfecp/manifest.json dist/mfecp/manifest.json
ReviewCard: props.title is now required
ReviewCard: props.product was removed
2 incompatible change(s)
```

```tsx
// The host, here in React. The remote may be a Vue app on another server.
<ReviewCard
  product="Turntable"
  onRate={({ stars }) => save(stars)}
  fallback={<Skeleton />}
  errorFallback={(error, retry) => <button onClick={retry}>{error.code}</button>}
/>
```

> **Status: proof of concept.** Every API may change.

## When to use it

- Parts of a page are deployed by different teams, on different schedules.
- You move from one framework to another step by step.
- You embed widgets into sites you do not control, or partners you trust extend yours.

**When not to:** one team, or teams that release together, are better off with a normal package. If everybody uses the
same framework and wants to share it and its context at runtime, look at Module Federation first. For code you do not
trust, use an iframe.

## How it works

1. The remote publishes a JSON manifest, one browser ES module per component, and the types of each contract.
2. `mfecp pull` writes the types into the host. `mfecp check` compares contracts in CI, on either side.
3. The host reads the manifest, checks protocol and contract number, and loads the module with a native `import()`.
4. The module mounts its own framework root. Props go in, events come out, failures stay inside.

The host needs no bundler plugin and does not share a framework copy with the remote. Both can be
deployed, upgraded and rolled back on their own.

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

Each was tested with eight remotes: React, Vue, Svelte and Angular on Vite, React on webpack, Vue on Rspack, TanStack
Start (SSR) and Next.js (ISR). See the [examples](examples).

## Install

The packages are public, but on GitHub Packages, which wants a token even for public ones. Once per project, add this line to `.npmrc`:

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
| Build a remote with webpack or Rspack | [webpack and Rspack](docs/guides/webpack.md) |
| Use images, fonts and files from `public/` | [Images and static files](docs/guides/assets.md) |
| Share the session, language and theme, open dialogs | [Session, language, theme and dialogs](docs/guides/environment.md) |
| Keep global styles out of the host | [Styles](docs/guides/styles.md) |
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
| [`@lordpluha/mfecp-webpack`](packages/webpack) | The same for webpack and Rspack, without a development server |
| [`@lordpluha/mfecp-cli`](packages/cli) | Pulls the contracts of a remote and finds incompatible changes |
| [`@lordpluha/mfecp-core`](packages/core) | Contract types, loader, mount session, render endpoint. No framework |

## Limits to know first

- **It is not a sandbox.** A remote runs with all rights of the page. Load only remotes you trust. See [Security](SECURITY.md).
- **Each remote brings its framework.** Two React remotes load React twice, see [Size](docs/guides/size.md).
- **No children, slots or context across the boundary.** Only props and events.
  [How to share a session, a language and a theme](docs/guides/environment.md).
- **Props are not validated at runtime.** `mfecp check` compares the types before a deployment.
- **Styles are not isolated** beyond what CSS Modules or scoped styles do.
  [How to check a remote for global styles](docs/guides/styles.md).

## License

[Apache-2.0](LICENSE). Copyright 2026 Vladyslav Tesliuk.
