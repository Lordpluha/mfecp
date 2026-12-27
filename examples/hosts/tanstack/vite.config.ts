import { STATIC_REMOTES } from '@poc/contract'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import react from '@vitejs/plugin-react'
import { nitro } from 'nitro/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  // Only for this workspace: the linked MFECP package has a React of its own for development.
  resolve: { dedupe: ['react', 'react-dom'] },
  plugins: [tanstackStart(), nitro({
      // Nitro has to render these pages itself. It does not serve the ones that Start's own `prerender` writes.
      prerender: { routes: STATIC_REMOTES.map((remote) => `/ssg/${remote}`), crawlLinks: false },
    }), react()],
})
