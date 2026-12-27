import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import react from '@vitejs/plugin-react'
import { nitro } from 'nitro/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  // Only for this workspace: the linked MFECP package has a React of its own for development.
  resolve: { dedupe: ['react', 'react-dom'] },
  plugins: [tanstackStart(), nitro(), react()],
})
