export const dev = process.env.POC_MODE === 'dev'

export const REMOTES = { react: 4201, vue: 4211, svelte: 4221, angular: 4231, tanstack: 4241, next: 4251 }
/** The Next.js remote has no render endpoint, so hosts render it in the browser. */
export const RENDERING_REMOTES = Object.fromEntries(Object.entries(REMOTES).filter(([name]) => name !== 'next'))
export const CSR_HOSTS = { react: 4200, vue: 4210, svelte: 4220, angular: 4230 }
export const SSR_HOSTS = { next: 4300, tanstack: 4310, sveltekit: 4320, nuxt: 4330, 'angular-ssr': 4340 }
