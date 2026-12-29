# Examples

One contract (`contract/`), eight remotes that implement it, and nine hosts. Every host can show every remote, whatever framework
and rendering mode either side uses.

```sh
pnpm install
pnpm examples:csr   # hosts that render in the browser
pnpm examples:ssr   # hosts that render on the server
```

The client-side hosts and all remotes are also [online](https://lordpluha.github.io/mfecp/), as static files.

## Rendering modes

| Host / Remote | With a render endpoint | Without one |
| --- | --- | --- |
| **CSR** | Rendered in the browser | Rendered in the browser |
| **SSR** | In the HTML of every response, then hydrated | `fallback` in the HTML, then the browser renders |
| **SSG** | In the HTML since the build, then hydrated | the same |
| **ISR** | In the HTML, renewed in the background | the same |

How a remote renders *its own* pages makes no difference. Hosts load only the exposed module.

## Remotes

| Folder | App | Own pages | Render endpoint | URL |
| --- | --- | --- | --- | --- |
| `remotes/react` | Vite | CSR | yes | http://localhost:4201 |
| `remotes/vue` | Vite | CSR | yes | http://localhost:4211 |
| `remotes/svelte` | Vite | CSR | yes | http://localhost:4221 |
| `remotes/angular` | Vite | CSR | yes | http://localhost:4231 |
| `remotes/tanstack` | TanStack Start | SSR | yes | http://localhost:4241 |
| `remotes/next` | Next.js | ISR | yes | http://localhost:4251 |
| `remotes/webpack` | React with webpack | CSR | yes | http://localhost:4271 |
| `remotes/rspack` | Vue with Rspack | CSR | yes | http://localhost:4281 |

`remotes/support` (http://localhost:4261) is not a review card but a form in a dialog. It has an API with a session on
port 4262, and takes over the host's language and theme. The React and the Vue host show it on `/support`. See
[the guide](../docs/guides/environment.md).

## Hosts

| Folder | CSR | SSR | SSG | ISR | URL |
| --- | --- | --- | --- | --- | --- |
| `hosts/react` | `/` | | | | http://localhost:4200 |
| `hosts/vue` | `/` | | | | http://localhost:4210 |
| `hosts/svelte` | `/` | | | | http://localhost:4220 |
| `hosts/angular` | `/` | | | | http://localhost:4230 |
| `hosts/next` | | `/` | `/ssg/vue` | `/isr/vue` | http://localhost:4300 |
| `hosts/tanstack` | | `/` | `/ssg/vue` | | http://localhost:4310 |
| `hosts/sveltekit` | | `/` | `/ssg/vue` | | http://localhost:4320 |
| `hosts/nuxt` | | `/` | `/ssg/vue` | `/isr/vue` | http://localhost:4330 |
| `hosts/angular-ssr` | | `/` | `/ssg/vue` | | http://localhost:4340 |

On `/`, add `?remote=react`, `vue`, `svelte`, `angular`, `tanstack`, `next`, `webpack` or `rspack` to choose the remote,
`client-only` for one without a render endpoint, or `offline` to see an outage. SSG and ISR pages take the name from the path. They are static only after a build:

```sh
pnpm build
node examples/serve/with-remotes.ts pnpm --filter @poc/host-next start
```

SvelteKit, TanStack Start and Angular have no ISR of their own that works on every server. There it is a matter
of caching the SSR page in a CDN with `stale-while-revalidate`.

## Other folders

- `serve/index.ts`: production server of the Vite remotes, static files with CORS plus the render endpoint.
- `serve/with-remotes.ts`: runs a command while the remotes are up. Static pages need them during the build.
- `e2e/`: browser tests. `pnpm --filter @poc/e2e e2e:csr` or `e2e:ssr`, with `POC_MODE=dev` for dev servers.
