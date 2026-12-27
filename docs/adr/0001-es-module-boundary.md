# ADR-0001: The component boundary is an ES module, not a custom element

Status: Proposed. Date: 2026-12-27

## Context

A host must render a component that another team builds and deploys separately, possibly with another
framework or another version of the same one. The first target is a TanStack Start remote in a Next.js
App Router host.

## Decision

A remote publishes a JSON manifest and one browser ES module per component. The module's default export
is a `RemoteComponent`: `protocol`, `meta` and `mount(target, context)`. The host loads it with a native
`import()`. Each mount is a separate framework root.

## Alternatives

| Option | Why not |
| --- | --- |
| Custom elements | They leave loading, versions, types, errors and server rendering open. Mount errors do not reach the host, and properties set before the definition are lost. Name collisions are solved only in browsers with scoped registries. Still a valid way to *consume* a remote. See the [comparison](../research/custom-elements.md). |
| Module Federation build plugin | `nextjs-mf` does not support the App Router and is being retired. It would couple the protocol to a bundler. |
| Module Federation runtime | Works, and allows sharing React. It adds a dependency the PoC does not need. Can become a loader through `importModule`. |
| Rendering in the host's React tree | Gives context and children, but only between compatible React versions, so it cannot be the general contract. |
| iframe | Real isolation, but layout, focus and overlays break at its edge. Right for untrusted code. |

## Consequences

- No Next.js internals and no host build plugin. Verified with Turbopack and webpack.
- Host and remote may run different React versions, at the cost of a second copy of React.
- Children and context need explicit protocol features later. Server rendering: ADR-0002.
- A remote runs with the page's full rights. The origin check on entries is not a sandbox.

## Evidence

`examples`: nine hosts with six remotes each, across React, Vue, Svelte and Angular.
The comparison with custom elements was run in Chromium, see [research](../research/custom-elements.md).
