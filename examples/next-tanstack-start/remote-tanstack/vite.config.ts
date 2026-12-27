import { mfecpDev } from '@lordpluha/mfecp-vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'
import { nitro } from 'nitro/vite'
import { defineConfig } from 'vite'
import mfecp from './mfecp.config.ts'

export default defineConfig({
  // Nitro turns Vite's CORS off unless it is set here. The host imports dev modules cross-origin.
  server: { cors: { origin: 'http://localhost:4100' } },
  // The linked @lordpluha/mfecp-react has a React of its own for development; use this app's.
  resolve: { dedupe: ['react', 'react-dom'] },
  plugins: [
    mfecpDev(mfecp),
    tanstackStart(),
    nitro({
      // Cross-origin ES modules require CORS. A real remote should list its hosts.
      routeRules: { '/mfecp/**': { cors: true } },
    }),
    viteReact(),
  ],
})
