# MFECP draft 0.1

Status: working draft. It describes what the proof of concept implements, and anything may change.
MUST, SHOULD and MAY are used as in RFC 2119.

## Manifest

A remote MUST serve a JSON document:

```json
{
  "protocol": "0.1",
  "name": "catalog",
  "version": "0.1.0",
  "components": {
    "ProductCard": { "entry": "./assets/ProductCard-abc.js", "css": ["./assets/ProductCard-def.css"], "render": "/api/mfecp/ProductCard" }
  }
}
```

- URLs are relative to the manifest. A host MUST refuse one on another origin.
- A host MUST check `protocol` before it reads other fields, and MUST ignore unknown fields.
- While the version is 0.x, versions are compatible only when equal.
- The manifest, `entry`, `css` and every module they import MUST be readable across origins without credentials.
  Hosts MUST request them without credentials.
- `render` is optional, see Server rendering.
- `entry` and `css` SHOULD contain a content hash. The manifest SHOULD be revalidated on each page load.

## Entry module

`entry` is a browser ES module. Its default export implements `RemoteComponent`
(`packages/core/src/contract.ts`): `protocol`, `meta.name`, `meta.events` and `mount`.
Importing it MUST NOT change the page.

## Lifecycle

`mount(target, { props, emit, onError, signal })` returns an instance, or a promise of one.

1. The host MUST pass an element that no other mount uses. It MUST be empty unless `hydrateId` is set.
2. The remote SHOULD settle `mount` only once its first render is in the DOM.
3. `update(props)` replaces all props. A missing key is unset.
4. The host MUST NOT call `update` before `mount` settles. It holds updates and applies only the newest.
5. If the host disposes of a pending mount, it aborts `signal` and calls `unmount` once `mount` settles.
6. The host MUST call `unmount` at most once. The remote MUST release everything the mount created.
7. After disposal the host MUST ignore events and errors from that mount.

## Server rendering

A remote MAY offer an HTTP endpoint per component, named by `render`. Host servers call it; browsers do not.

- Request: `POST` with the JSON body `{ "protocol", "id", "props" }`. `id` matches `[A-Za-z0-9_-]{1,64}` and is
  unique within the page.
- Response: status 200 and the JSON body `{ "html" }`. The HTML MUST contain only absolute URLs and no scripts.
- The host MUST NOT follow redirects, and MUST render in the browser if anything here fails.
- The host MUST place the HTML in an element of its own, together with the component's stylesheets.
- If `meta.hydrates` is true and the loaded `entry` is the one the manifest named when the HTML was rendered, the
  host passes that element as `target`, `id` as `hydrateId`, and the props as they
  were after JSON. Changed props follow as an `update`. `mount` MUST then take over the existing HTML.
- Otherwise the host mounts into another element and removes the HTML once `mount` settles.

## Data

- Props are passed by reference in one JavaScript realm. The remote MUST NOT mutate them.
- Events go one way and have one payload and no return value.
- Framework elements, children and context MUST NOT cross the boundary.

## Errors

A failure ends the mount and is reported once, with one of these codes: `MANIFEST_UNAVAILABLE`,
`MANIFEST_INVALID`, `PROTOCOL_UNSUPPORTED`, `COMPONENT_UNKNOWN`, `ORIGIN_REFUSED`, `ENTRY_UNAVAILABLE`,
`ENTRY_INVALID`, `TIMEOUT`, `REMOTE_FAILED`. Server rendering adds `RENDER_FAILED`, which does not end a mount.

## Open questions

Slots; streaming of server-rendered HTML; runtime prop schemas; component-level contract versions and
compatibility checks; shared dependencies; style isolation; shared state.
