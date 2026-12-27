# Getting started

You will expose a component from one Vite app and use it in another. The example uses React on both sides;
for other frameworks only the marked files differ, see [Frameworks](guides/frameworks.md).

Before you start, set up access to the private registry: [Installation](guides/installation.md).

## 1. Write the contract

The contract is a TypeScript type. It lives in the remote; the host gets a copy with a command in step 3.

```ts
// src/contract.ts
export interface ReviewCardContract {
  props: { product: string }
  events: { rate: { stars: number } }
}
```

Props must be plain data. An event has one payload and no return value.

## 2. Expose the component from the remote

```sh
npm install @lordpluha/mfecp-react
npm install -D @lordpluha/mfecp-vite
```

```tsx
// src/mfecp/ReviewCard.tsx: an ordinary component. The event `rate` arrives as the prop `onRate`.
import type { ContractProps } from '@lordpluha/mfecp-react/remote'
import type { ReviewCardContract } from '../contract'

export function ReviewCard({ product, onRate }: ContractProps<ReviewCardContract>) {
  return <button onClick={() => onRate?.({ stars: 5 })}>Rate {product}</button>
}
```

```ts
// src/mfecp/ReviewCard.expose.ts
import { exposeReact } from '@lordpluha/mfecp-react/remote'
import type { ReviewCardContract } from '../contract'
import { ReviewCard } from './ReviewCard'

export default exposeReact<ReviewCardContract>(ReviewCard, { name: 'ReviewCard', events: { rate: true } })
```

```ts
// vite.config.ts
import { mfecp } from '@lordpluha/mfecp-vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [
    react(),
    mfecp({
      name: 'reviews',
      version: '1.0.0',
      exposes: { ReviewCard: './src/mfecp/ReviewCard.expose.ts' },
    }),
  ],
})
```

Run `npx vite --port 5001` and open `http://localhost:5001/mfecp/manifest.json`. You should see `ReviewCard`.

## 3. Use it in the host

With the remote running:

```sh
npm install @lordpluha/mfecp-react
npm install -D @lordpluha/mfecp-cli
npx mfecp pull http://localhost:5001/mfecp/manifest.json --out src/remotes/reviews.ts
```

```tsx
// remotes.ts: at module scope, not inside a component
import { createRemoteComponent } from '@lordpluha/mfecp-react/host'
import { ReviewCardReference } from './remotes/reviews'

export const ReviewCard = createRemoteComponent(ReviewCardReference)
```

```tsx
<ReviewCard
  product="Turntable"
  onRate={({ stars }) => console.log(stars)}
  fallback={<p>Loading…</p>}
  errorFallback={(error, retry) => <button onClick={retry}>{error.code}, try again</button>}
/>
```

Edits in the remote now appear in the host through HMR.

## 4. Deploy

`vite build` puts the app, the components and `mfecp/manifest.json` into `dist`. Deploy it as before, and:

1. Allow other origins to read `/mfecp/` and `/assets/`: [CORS and deployment](guides/cors.md).
2. Pull the contract again from the public manifest URL.
3. Let CI run `mfecp check`, so that an incompatible change does not reach users: [Contracts](guides/contracts.md).

## Next

- [Share, check and change contracts](guides/contracts.md)
- [Render the remote on the server](guides/ssr.md)
- [Share the session, language and theme](guides/environment.md)
- [Images and static files](guides/assets.md)
- [All options and error codes](reference.md)
