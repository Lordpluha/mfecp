import { mfecpDev } from '@lordpluha/mfecp-vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'
import { nitro } from 'nitro/vite'
import { defineConfig } from 'vite'
import mfecp from './mfecp.config.ts'

export default defineConfig({
  // The linked @lordpluha/mfecp-react has a React of its own for development; use this app's.
  resolve: { dedupe: ['react', 'react-dom'] },
  plugins: [
    mfecpDev(mfecp),
    tanstackStart(),
    nitro({
      // Public files without cookies, so any page may read them. See docs/guides/cors.md.
      routeRules: {
        '/mfecp/**': { headers: { 'access-control-allow-origin': '*', 'cache-control': 'no-cache' } },
        '/mfecp/assets/**': { headers: { 'cache-control': 'public, max-age=31536000, immutable' } },
      },
    }),
    viteReact(),
  ],
})
