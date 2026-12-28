export const dev = process.env.POC_MODE === 'dev'

/** Set by `scripts/test-skew.mjs`: the side that comes from the last release. */
const previousSide = process.env.PREVIOUS && process.env.PREVIOUS_SIDE

export const REMOTES = {
  react: 4201,
  vue: 4211,
  svelte: 4221,
  angular: 4231,
  tanstack: 4241,
  next: 4251,
  // Not in releases before 0.5, neither as remotes nor as names that the hosts know.
  ...(!previousSide && { webpack: 4271, rspack: 4281 }),
}
/** Before 0.5 the Next.js remote had no render endpoint, so hosts rendered it in the browser. */
export const RENDERING_REMOTES = Object.fromEntries(
  Object.entries(REMOTES).filter(([name]) => name !== 'next' || previousSide !== 'remote'),
)
export const CSR_HOSTS = { react: 4200, vue: 4210, svelte: 4220, angular: 4230 }
export const SSR_HOSTS = { next: 4300, tanstack: 4310, sveltekit: 4320, nuxt: 4330, 'angular-ssr': 4340 }
