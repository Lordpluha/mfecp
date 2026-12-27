# mfecp
MFECP is an open protocol for interoperable micro-frontends. It defines a typed component contract for mounting, updating, unmounting, events, and capabilities, so independently deployed applications built with different frameworks can work together through predictable boundaries across client and server environments.

> **Status: proof of concept.** Packages are private and every API may change.

- Working examples: [React + Vite](examples/react-vite/README.md),
  [TanStack Start inside Next.js](examples/next-tanstack-start/README.md)
- [Protocol draft](spec/draft-0.md)
- [Decisions](docs/adr) and [prior art](docs/research/prior-art.md)
- [Releasing and installing](docs/releasing.md)

| Package | Role |
| --- | --- |
| `@lordpluha/mfecp-core` | Contract types, loader and mount session. No framework |
| `@lordpluha/mfecp-react` | `createRemoteComponent` for hosts, `exposeReact` for remotes |
| `@lordpluha/mfecp-vite` | Builds exposed components and serves them in development |
