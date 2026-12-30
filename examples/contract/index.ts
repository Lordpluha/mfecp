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
  webpack: 4271,
  rspack: 4281,
  // Has no render endpoint, so every host renders it in the browser.
  'client-only': 4261,
  // Nothing listens there, to show what an outage does to the page.
  offline: 4299,
}

export const REMOTES = Object.keys(PORTS)

/** Remotes for pages that are rendered during the build, which an outage would break. */
export const STATIC_REMOTES = REMOTES.filter((remote) => remote !== 'offline' && remote !== 'client-only')

/** Set in the pages of the public demo, where every remote is a folder of one site. See `site/build.mjs`. */
const { REMOTES_URL } = globalThis as { REMOTES_URL?: string }

/** Every remote implements the same contract, so a host picks one by name and changes nothing else. */
export const reviewCard = (remote: string) => ({
  manifest: REMOTES_URL
    ? `${REMOTES_URL}/${remote}/mfecp/manifest.json`
    : `http://localhost:${PORTS[remote] ?? PORTS.react}/mfecp/manifest.json`,
  name: 'ReviewCard',
})

export const initialProps: ReviewCardContract['props'] = { product: 'Turntable', note: 'Sale' }

/** A component that loads its data on the server. Only the Angular remote has it. */
export interface QuestionsContract {
  props: { heading: string }
  events: { ask: { text: string } }
}

/** A component with an API, a session, languages and a theme. See docs/guides/environment.md. */
export interface SupportFormContract {
  props: {
    /** BCP 47, such as `uk-UA`. */
    locale: string
    /** Missing while the user is signed out. The host raises it whenever it has renewed the session. */
    session?: number
  }
  events: {
    sent: { id: string }
    /** The host renews the session and raises `session`, or removes it if it cannot. */
    sessionExpired: null
  }
}

export const supportForm = { manifest: 'http://localhost:4261/mfecp/manifest.json', name: 'SupportForm' }

/** Stands for the login of the host's site. */
export async function signIn() {
  const response = await fetch('http://localhost:4262/session', { method: 'POST', credentials: 'include' })
  if (!response.ok) throw new Error(`Cannot sign in: ${response.status}`)
}
