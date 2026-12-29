# MFECP: instructions for coding agents

MFECP is a component contract for independently deployed microfrontends: a JSON manifest plus one browser
ES module per component. The protocol (`spec/`) is separate from this TypeScript implementation.
Proof of concept, version 0.x.

## Commands

Node 24 and pnpm (version in `package.json`). Run from the root.

| Command | Purpose |
| --- | --- |
| `pnpm run setup` | Install, build the packages, download the browsers for the tests |
| `pnpm build:packages` | Build `packages/*`. Examples and tests use the built output, so run it after every change there |
| `pnpm typecheck`, `pnpm test` | Types of everything, unit tests of the packages |
| `pnpm test:mutation` | Changes the code of the packages and expects a unit test to fail. Takes about ten minutes. For one package: `pnpm --filter @lordpluha/mfecp-react test:mutation`. The minimum is in its `stryker.config.json` |
| `pnpm e2e` | Browser tests in production mode. Needs `pnpm build` |
| `pnpm e2e:dev` | The same against development servers, including HMR |
| `pnpm test:skew` | Browser tests with the last release as remote, then as host. Needs `pnpm build` |
| `pnpm test:install` | Installs the packed packages with npm, pnpm, Yarn and Bun |
| `pnpm run verify` | All of the above, as CI does |

One suite: `pnpm --filter @poc/e2e e2e:ssr -g "nuxt renders vue"`. Suites share ports 42xx and 43xx, so run
one at a time. If a port is taken, find out whose server it is; never kill a process you did not start.

## Layout

- `packages/core`: contract types, manifest loader, mount session, render endpoint. No framework, no dependencies.
- `packages/{react,vue,svelte,angular}`: adapters. `/host` consumes, `/remote` exposes, `/server` renders.
- `packages/vite`: build and dev server plugin for remotes.
- `packages/webpack`: build plugin for remotes, for webpack and Rspack.
- `packages/cli`: describes contracts as types, `mfecp pull` and `mfecp check`. Runs on Node with its own TypeScript.
- `packages/mfecp`: only runs the CLI. Holds the name on npmjs.com, so that `npx mfecp` cannot fetch a stranger's package.
- `testing`: the unit tests that all adapters share, for hosts, remotes and server rendering.
- `examples/hosts/*` and `examples/remotes/*`: every host shows every remote, in CSR, SSR, SSG and ISR. Tests in
  `examples/e2e`. See `examples/README.md`.
- `site`: the public page, https://lordpluha.github.io/mfecp/, with the client-side hosts and the remotes as static files.
  `pnpm build:site`, then `pnpm --filter @poc/site test`. Pushes to `develop` deploy it.
- `spec/draft-0.md`, `docs/adr/`, `docs/guides/`.

## Rules

- Code, comments, docs and commit messages are in English.
- Ordering and lifecycle rules live in `packages/core/src/session.ts`. Adapters stay thin; do not repeat the rules there.
- `/remote` has two builds, picked by export conditions: `browser` mounts, `default` renders to HTML.
  Keep both in step, and keep server-only imports out of the browser build.
- The core must not depend on a framework, a bundler or Node.
- A change of the protocol needs the spec, the types and, if it is a decision with alternatives, an ADR.
- Describe only what a test or a run has shown. Mark the rest as not verified.
- Framework isolation is not security isolation. Do not call it a sandbox.
- Add a dependency only when the platform and the current ones cannot do the job.
- Each change to a package needs a changeset: `pnpm changeset`. During 0.x a breaking change is `minor`.

## Git and releases

Branch from `develop` and open a pull request into it. `master` holds released code only.
Never publish, tag, merge a release or change repository visibility unless the maintainer asks for it.
See `docs/releasing.md`.
