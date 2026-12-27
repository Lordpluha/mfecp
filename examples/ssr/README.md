# Example: server rendering

Five hosts render remote components on their servers: the four remotes of `examples/frameworks`, and
`remote-tanstack` (http://localhost:4241), a TanStack Start app that uses its own server routes.

```sh
pnpm install
pnpm example:ssr
```

| Host | URL | Where the remote is rendered |
| --- | --- | --- |
| Next.js | http://localhost:4300 | `app/page.tsx` |
| TanStack Start | http://localhost:4310 | `src/routes/index.tsx` |
| SvelteKit | http://localhost:4320 | `src/routes/+page.server.ts` |
| Nuxt | http://localhost:4330 | `app/app.vue` |
| Angular SSR | http://localhost:4340 | `src/app/app.ts` |

Add `?remote=react`, `vue`, `svelte`, `angular`, `tanstack` or `offline`. Turn JavaScript off to see the server's part alone.

Tests: `pnpm --filter @poc/e2e-ssr e2e` (after `pnpm build`) and `e2e:dev`.
Guide: [Server rendering](../../docs/guides/ssr.md).
