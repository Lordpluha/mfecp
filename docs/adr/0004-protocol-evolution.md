# ADR-0004: Hosts understand the previous protocol version too

Status: Proposed. Date: 2026-12-27

## Context

Hosts accepted only their own protocol version. The first change of the version would therefore have forced every
host and remote to be deployed at the same moment, which is what the protocol exists to avoid.

## Decision

- An implementation supports its own version and the one before, for hosts and for render endpoints.
- A host speaks the version of the remote's manifest, also in render requests.
- A remote publishes one version. Hosts are updated first, remotes when their hosts are ready.
- Optional fields do not change the version.

## Alternatives

| Option | Why not |
| --- | --- |
| Remotes publish several manifests | The remote would have to build every component for each version. There are more remotes than hosts in most setups. |
| Negotiation, with the host asking for a version | Needs a server on the remote's side. Static hosting is enough today. |
| Accept any 0.x and hope | Errors would appear somewhere inside a component. |

## Consequences

- Each version change carries the code for one older version, and removing it is a breaking release.
- A remote used by many hosts waits for the slowest one. `PROTOCOL_UNSUPPORTED` tells which side is behind.

## Evidence

There is only version 0.1 so far. Unit tests run the loader and the render endpoint as a future 0.2.
`pnpm test:skew` runs the browser tests with the last release on one side and the working tree on the other. It
passed against v0.2.0 and v0.3.0, in both directions.
