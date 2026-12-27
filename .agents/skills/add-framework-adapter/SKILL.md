---
name: add-framework-adapter
description: Add support for another UI framework to MFECP (for example Solid, Preact or Lit), as host, remote or both. Use when asked for a new adapter package.
---

# Add a framework adapter

Read `packages/core/src/{contract,session,ssr}.ts` and the closest adapter first: `packages/vue` for plain
TypeScript, `packages/svelte` for a framework with its own compiler, `packages/angular` for dependency injection.

## Remote, `src/remote.ts`

- `expose<Framework>(Component, { name, events })` returns a `RemoteComponent`.
- `mount` settles once the first render is in the DOM. A failing first render rejects it.
- `update` replaces all props; a missing key is unset. State inside the component survives.
- Render errors go to `onError`. A failing event handler leaves the component mounted.
- `unmount` releases everything, also when it follows an aborted mount.

## Remote server build, `src/remote.server.ts`

- The same function returns a `ServerComponent` with `render(props, { id })`.
- Set `meta.hydrates` in both builds if `mount` can take over that HTML when given `hydrateId`. Otherwise
  leave it out, and the host swaps the HTML after a normal mount.

## Host, `src/host.ts`

- `createRemoteComponent<C>(reference, options)` gives a component of the framework, typed by the contract.
- Use `createSession` and `createTarget`. Create the target after mounting, never on the server.
- Compare props with `shallowEqual`. A new handler must not cause an update of the remote.
- Support a loading fallback, an error fallback with `retry`, and `ssr`.

## Done when

- `package.json` has the same shape as its neighbours: `exports` with a `browser` condition, `files`,
  `publishConfig`, `repository`, framework as a peer dependency.
- The shared unit tests from `testing/` pass: `testHost`, `testRemote` and `testServer`. See `packages/vue/test`.
  `test:mutation` has a minimum in `stryker.config.json`, and CI lists the package in the job `mutation`.
- `examples/e2e/conformance.csr.spec.ts` passes. It tests the rules of the spec for each side alone.
- `examples` has a host and a remote for it, listed in `contract/index.ts` and `e2e/servers.ts`, and all pairs
  pass in both modes, including SSR and SSG if the framework has them.
- `scripts/test-install.mjs`, `docs/guides/frameworks.md`, the README tables and a changeset are updated.
