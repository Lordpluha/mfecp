# @lordpluha/mfecp-react

Expose a component from the remote:

```ts
import { exposeReact } from '@lordpluha/mfecp-react/remote'

export default exposeReact<ProductCardContract>(ProductCard, { name: 'ProductCard', events: { addToCart: true } })
```

Use it in the host. In Next.js, do this in a `'use client'` module:

```ts
import { createRemoteComponent } from '@lordpluha/mfecp-react/host'

export const ProductCard = createRemoteComponent<ProductCardContract>({ manifest: url, name: 'ProductCard' })
```

The remote is rendered in the browser only; the server renders `fallback`.
Proof of concept: the API may change in any 0.x release.
