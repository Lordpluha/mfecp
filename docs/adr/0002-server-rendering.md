# ADR-0002: The remote renders its own HTML, over HTTP

Status: Proposed. Date: 2026-12-27

## Context

ADR-0001 left server rendering open. Hosts such as Next.js, Nuxt, SvelteKit, TanStack Start and Angular SSR
should be able to send a remote's content in the first response, whatever framework the remote uses.

## Decision

- The manifest may name a render endpoint per component, on the remote's origin.
- The host's server posts `{ protocol, id, props }` and gets `{ html }`.
- The host inserts the HTML and passes the same props and id to `mount`, which hydrates if `meta.hydrates` is set.
  Otherwise the host mounts next to the HTML and swaps the two when the mount has settled.
- The host remembers which module the HTML belongs to. If the browser loads another version, it replaces the HTML.
  This matters most for static pages, which can be much older than the remote.
- Any failure on this path falls back to rendering in the browser.
- The call is explicit: the application calls `renderRemoteComponent` and passes on the result.

## Alternatives

| Option | Why not |
| --- | --- |
| Import the remote's server bundle into the host's server | Remote code would run in the host's server process, with its secrets and memory. Next.js and others also complicate loading code at runtime. |
| Composition at the edge (ESI, server-side includes) | Needs particular infrastructure, and the application does not know the result, so props cannot be shared with hydration. |
| An adapter that fetches by itself during rendering | Each framework has its own and changing rules for async rendering and for moving data to the browser. An explicit call uses what each framework already has. |
| Streaming HTML | Better first paint for slow remotes. Needs a different protocol per framework. Can be added later. |

## Consequences

- One more request between servers for each component. The timeout is 2 seconds by default.
- A remote with server rendering needs a server, not only static hosting, and must know its public origin.
- Props appear in the remote's server, so they follow its rules for logs and personal data.
- Angular remotes were not hydrated until 0.7, because Angular only supports whole documents that it bootstrapped. The
  adapter now carries Angular's `TransferState` in an attribute instead of a script. It also imitates one internal
  detail, the comment `nghm` in the body. If a new Angular looks for something else, the component is rendered anew.

## Evidence

`examples`: SSR and SSG in five hosts, ISR in two, with five rendering remotes each. SSR also with JavaScript off
and in development.
