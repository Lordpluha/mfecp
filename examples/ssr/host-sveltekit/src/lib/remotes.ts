import type { ReviewCardContract } from '@poc/contract'

const PORTS: Record<string, number> = { react: 4201, vue: 4211, svelte: 4221, angular: 4231 }

export const REMOTES = Object.keys(PORTS)

/** `?remote=vue` picks the implementation. The host code is the same for all of them. */
export const reviewCard = (remote: string) => ({
  manifest: `http://localhost:${PORTS[remote] ?? PORTS.react}/mfecp/manifest.json`,
  name: 'ReviewCard',
})

export const initialProps: ReviewCardContract['props'] = { product: 'Turntable', note: 'Sale' }
