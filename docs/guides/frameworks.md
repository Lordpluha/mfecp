# Frameworks

The contract is the same everywhere:

```ts
export interface ReviewCardContract {
  props: { product: string; note?: string }
  events: { rate: { stars: number } }
}
```

All hosts share these rules:

- Call `createRemoteComponent` at module scope. Angular is the exception: anywhere is fine.
- Props are always sent as a full set. Leaving one out unsets it.
- A new event handler does not re-render the remote. Changed props do, by shallow comparison.
- The wrapper element has `data-mfecp="<name>"` and is hidden until the remote is ready.

Complete, tested code: [`examples`](../../examples).

## React

```tsx
// Remote: src/mfecp/ReviewCard.expose.ts. The component gets `onRate`.
import { exposeReact } from '@lordpluha/mfecp-react/remote'
export default exposeReact<ReviewCardContract>(ReviewCard, { name: 'ReviewCard', events: { rate: true } })
```

```tsx
// Host
import { createRemoteComponent } from '@lordpluha/mfecp-react/host'
const ReviewCard = createRemoteComponent<ReviewCardContract>({ manifest, name: 'ReviewCard' })

<ReviewCard product="Turntable" onRate={save} fallback={<Spinner />} errorFallback={(error, retry) => …} />
```

In Next.js, call `createRemoteComponent` in a `'use client'` module.

## Vue

```vue
<!-- Remote: src/mfecp/ReviewCard.vue. Ordinary props and emits. -->
<script setup lang="ts">
defineProps<{ product: string; note?: string }>()
const emit = defineEmits<{ rate: [payload: { stars: number }] }>()
</script>
```

```ts
// Remote: src/mfecp/ReviewCard.expose.ts
import { exposeVue } from '@lordpluha/mfecp-vue/remote'
export default exposeVue<ReviewCardContract>(ReviewCard, {
  name: 'ReviewCard',
  events: { rate: true },
  setup: (app) => app.use(createPinia()), // optional, runs for every mount
})
```

```vue
<!-- Host. ReviewCard = createRemoteComponent<ReviewCardContract>(…) from '@lordpluha/mfecp-vue/host' -->
<ReviewCard :product @rate="save($event.stars)">
  <template #fallback>Loading…</template>
  <template #errorFallback="{ error, retry }"><button @click="retry">{{ error.code }}</button></template>
</ReviewCard>
```

`class` and `style` go to the wrapper element. Write a boolean prop as `:sold-out="true"`: the short form
`sold-out` arrives as an empty string, because the prop's type is not known at runtime.

## Svelte

Svelte 5 with runes. Events are callback props, as usual in Svelte 5.

```svelte
<!-- Remote: src/mfecp/ReviewCard.svelte -->
<script lang="ts">
  import type { ContractProps } from '@lordpluha/mfecp-svelte/remote'
  const { product, note, onRate }: ContractProps<ReviewCardContract> = $props()
</script>
```

```ts
// Remote: src/mfecp/ReviewCard.expose.ts
import { exposeSvelte } from '@lordpluha/mfecp-svelte/remote'
export default exposeSvelte<ReviewCardContract>(ReviewCard, { name: 'ReviewCard', events: { rate: true } })
```

```svelte
<!-- Host. ReviewCard = createRemoteComponent<ReviewCardContract>(…) from '@lordpluha/mfecp-svelte/host' -->
<ReviewCard {product} onRate={({ stars }) => save(stars)}>
  {#snippet fallback()}Loading…{/snippet}
  {#snippet errorFallback(error, retry)}<button onclick={retry}>{error.code}</button>{/snippet}
</ReviewCard>
```

## Angular

A standalone component. Contract props are inputs, contract events are outputs. Remotes run without Zone.js,
so use signals or `markForCheck`.

```ts
// Remote: src/mfecp/ReviewCard.expose.ts
import { exposeAngular } from '@lordpluha/mfecp-angular/remote'
export default exposeAngular<ReviewCardContract>(ReviewCard, {
  name: 'ReviewCard',
  events: { rate: true },
  providers: [provideHttpClient()], // optional, created for every mount
})
```

```ts
// Remote: vite.config.ts. Component styles are inlined, or development would load them from the host.
import angular from '@analogjs/vite-plugin-angular'

export default defineConfig({
  plugins: [angular({ tsconfig: './tsconfig.json', externalizeStyles: false }), mfecp({ … })],
})
```

The tsconfig of the remote must not set `noEmit`, or the build is empty.

```ts
// Host, an ordinary Angular CLI project
import { createRemoteComponent, MfecpRemote } from '@lordpluha/mfecp-angular/host'

@Component({
  imports: [MfecpRemote],
  template: `
    <mfecp-remote [remote]="reviewCard" [props]="{ product: product() }" [on]="{ onRate: rate }">
      <ng-template #fallback>Loading…</ng-template>
      <ng-template #errorFallback let-error let-retry="retry">
        <button (click)="retry()">{{ error.code }}</button>
      </ng-template>
    </mfecp-remote>
  `,
})
export class Shop {
  reviewCard = createRemoteComponent<ReviewCardContract>({ manifest, name: 'ReviewCard' })
}
```

The host uses one `<mfecp-remote>` element instead of a component per remote, because Angular compiles
templates ahead of time. `props` and `on` are still checked against the contract.

## Remotes without a plain Vite client build

Next.js, TanStack Start, SvelteKit, Nuxt and Angular CLI own their client build. Build the exposed components on
their own into the public folder, and serve them from there:

```ts
// vite.mfecp.config.ts: run `vite build --config vite.mfecp.config.ts` before the app's build
import { mfecpBuild } from '@lordpluha/mfecp-vite'

export default defineConfig({
  plugins: [react(), mfecpBuild(options)],
  build: { outDir: 'public/mfecp', emptyOutDir: true },
})
```

If the framework runs on Vite, also add `mfecpDev(options)` to its main config for development with HMR.
Exposed modules are built without the framework's plugin, so its router, server functions and other magic
are not available in them.

Tested with TanStack Start ([`remotes/tanstack`](../../examples/remotes/tanstack)) and Next.js
([`remotes/next`](../../examples/remotes/next)). The same recipe for the other three as *remotes* has not been
tested. As hosts, all of them are.

### Next.js

Next.js does not use Vite, so its remote is built before the app, once for browsers and once for the server:

```sh
vite build --config vite.mfecp.config.ts
vite build --config vite.mfecp.config.ts --ssr virtual:mfecp-server --outDir .mfecp
next build
```

With `server` and `origin` in the [options](ssr.md#remote), a route handler answers the hosts:

```ts
// app/api/mfecp/[name]/route.ts
import { handler } from '../../../../.mfecp/server.js'

export const POST = (request: Request) => handler(request)
```

For type checks before the first build, declare the module as in
[`mfecp-server.d.ts`](../../examples/remotes/next/mfecp-server.d.ts). `server.js` contains its own React, because the one that Next.js gives to route handlers cannot render to HTML.

- In development, run both builds with `--watch` and reload the host's page after a change. There is no HMR. The
  second one also needs `--bypass-lock`, see the scripts of [`remotes/next`](../../examples/remotes/next/package.json).
- `virtual:mfecp-assets` needs an alias in `next.config.ts` if the app's own pages use the component too.

## Remotes with webpack or Rspack

See [webpack and Rspack](webpack.md).
