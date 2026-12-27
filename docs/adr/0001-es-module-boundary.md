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
| Custom elements | One global tag registry, so two versions of a component collide. No standard channel for mount errors or version negotiation. Properties set before upgrade need care. Still a valid way to *consume* a remote. |
| Module Federation build plugin | `nextjs-mf` does not support the App Router and is being retired. It would couple the protocol to a bundler. |
| Module Federation runtime | Works, and allows sharing React. It adds a dependency the PoC does not need. Can become a loader through `importModule`. |
| Rendering in the host's React tree | Gives context and children, but only between compatible React versions, so it cannot be the general contract. |
| iframe | Real isolation, but layout, focus and overlays break at its edge. Right for untrusted code. |

## Consequences

- No Next.js internals and no host build plugin. Verified with Turbopack and webpack.
- Host and remote may run different React versions, at the cost of a second copy of React.
- Children, context and server rendering need explicit protocol features later.
- A remote runs with the page's full rights. The origin check on entries is not a sandbox.

## Evidence

`examples/next-tanstack-start`. A cross-*framework* pair (Svelte in React) is not verified yet, and
neither is a comparison with custom elements plus generated wrappers. Accept or reject this ADR after both.
