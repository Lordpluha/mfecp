import { createRemoteComponent } from '@lordpluha/mfecp-angular/host'
import type { ReviewCardContract } from '@poc/contract'

const PORTS: Record<string, number> = { react: 4201, vue: 4211, svelte: 4221, angular: 4231 }

/** `?remote=vue` picks the implementation. The host code is the same for all of them. */
const port = PORTS[new URLSearchParams(location.search).get('remote') ?? 'react'] ?? PORTS.react

export const reviewCard = createRemoteComponent<ReviewCardContract>({
  manifest: `http://localhost:${port}/mfecp/manifest.json`,
  name: 'ReviewCard',
})
