# ADR-0003: Remotes publish their contract as types, and tools compare them

Status: Proposed. Date: 2026-12-27

## Context

Host and remote are deployed separately, but both rely on the same contract type. Until now teams had to share that
type by hand, and nothing noticed when the two sides drifted apart: a renamed prop only showed as a broken page.

## Decision

- The manifest may name a declaration file per component, `types`. It exports one interface, `Contract`, and imports
  nothing. The Vite plugin writes it from the type argument of `expose…<Contract>()`.
- `mfecp pull` writes the contracts of a remote into the host's source, with a typed reference per component.
- `mfecp check <used> <offered>` fails if a host written for the first contract would break with the second. Hosts
  run it against the deployed remote, remotes run it with their new build against the deployed one.
- The manifest may carry a contract number, `contract`. A host that names another number gets `CONTRACT_MISMATCH`
  before any code of the remote is loaded.

## Alternatives

| Option | Why not |
| --- | --- |
| A shared npm package with the types | Still possible. It says what a team intended, not what is deployed. |
| JSON Schema in the manifest | Neutral, and would allow checks at runtime. But it needs a conversion from and to TypeScript, loses comments and some types, and every page would download it. Can be added later as another field. |
| Semantic versions per component | Hosts can only act on "breaks" or "does not break", and `check` finds out which one it is. |
| Comparing at runtime in the browser | Costs every visitor time, and reports the problem after the deployment. |
| Copying the remote's `.d.ts` as it is | It may import files the host does not have, and would put foreign text into the host's source. |

## Consequences

- Only plain data can be described. A contract with a function or a `Date` still works in the browser, but the build
  warns and publishes no types for it.
- Contract types become public. `types: false` turns that off.
- The CLI brings its own TypeScript, so it does not depend on the version in the project.
- `check` cannot see a change of meaning, such as cents instead of euros. That is what the number is for.

## Evidence

The six example remotes, built with four frameworks and three build setups, publish the same file.
`packages/cli/test` covers the rules, `examples/e2e` the running remotes.
