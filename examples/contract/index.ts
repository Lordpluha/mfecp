/** One contract. Every remote in this example implements it, and every host consumes it. */
export interface ReviewCardContract {
  props: {
    product: string
    note?: string
  }
  events: {
    rate: { stars: number }
  }
}

const PORTS: Record<string, number> = {
  react: 4201,
  vue: 4211,
  svelte: 4221,
  angular: 4231,
  tanstack: 4241,
  next: 4251,
  // Nothing listens there, to show what an outage does to the page.
  offline: 4299,
}

export const REMOTES = Object.keys(PORTS)

/** Remotes for pages that are rendered during the build, which an outage would break. */
export const STATIC_REMOTES = REMOTES.filter((remote) => remote !== 'offline')

/** Every remote implements the same contract, so a host picks one by name and changes nothing else. */
export const reviewCard = (remote: string) => ({
  manifest: `http://localhost:${PORTS[remote] ?? PORTS.react}/mfecp/manifest.json`,
  name: 'ReviewCard',
})

export const initialProps: ReviewCardContract['props'] = { product: 'Turntable', note: 'Sale' }
