import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// A host needs no MFECP plugin.
export default defineConfig({
  // Only for this workspace: the linked MFECP package has a React of its own for development.
  resolve: { dedupe: ['react', 'react-dom'] },
  plugins: [react()],
})
