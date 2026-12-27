export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  telemetry: false,
  devtools: { enabled: false },
  // Only for this workspace: the linked MFECP package has a Vue of its own for development.
  vite: { resolve: { dedupe: ['vue'] } },
})
