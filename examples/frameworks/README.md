# Example: any framework in any framework

Four remotes implement one contract (`contract/index.ts`), and four hosts use it. That makes 16 pairs.

```sh
pnpm install
pnpm example:frameworks
```

| | Host | Remote, also an app of its own |
| --- | --- | --- |
| React | http://localhost:4200 | http://localhost:4201 |
| Vue | http://localhost:4210 | http://localhost:4211 |
| Svelte | http://localhost:4220 | http://localhost:4221 |
| Angular | http://localhost:4230 | http://localhost:4231 |

Add `?remote=react`, `vue`, `svelte` or `angular` to a host's URL to switch the implementation.

Tests: `pnpm --filter @poc/e2e-frameworks e2e` (after `pnpm build`) and `e2e:dev`. They cover mounting, props,
events, remote state, images and public files, lazy chunks, unmounting, failure and retry, and HMR.

`serve/` is the production server of the remotes: static files with CORS, and the render endpoint.
