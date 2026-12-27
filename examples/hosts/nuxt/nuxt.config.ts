import { STATIC_REMOTES } from '@poc/contract'

export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  nitro: { prerender: { routes: STATIC_REMOTES.map((remote) => `/ssg/${remote}`), crawlLinks: false } },
  routeRules: { '/isr/**': { swr: 2 } },
  telemetry: false,
  devtools: { enabled: false },
  // Only for this workspace: the linked MFECP package has a Vue of its own for development.
  vite: { resolve: { dedupe: ['vue'] } },
})
