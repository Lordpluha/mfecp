# React + Vite example

`remote-vite` (React 19.2.9) exposes `ReviewCard` and is also an application of its own.
`host-vite` (React 19.3.1) renders it as an ordinary typed React component.

```sh
pnpm install
pnpm poc:vite:dev                  # host: http://localhost:4200, remote: http://localhost:4201
pnpm build && pnpm poc:vite:start  # the same in production mode
```

- **Remote:** add `mfecp({ name, version, exposes })` to `vite.config.ts`. One `vite build` produces the
  application, the exposed modules and `/mfecp/manifest.json`.
- **Host:** needs no plugin, only `createRemoteComponent`.

`resolve.dedupe` in both configs is needed only because this workspace links the MFECP packages.
The limits are those of the [Next.js example](../next-tanstack-start/README.md#limits).
