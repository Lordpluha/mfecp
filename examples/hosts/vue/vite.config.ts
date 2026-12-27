import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

// A host needs no MFECP plugin.
export default defineConfig({
  // Only for this workspace: the linked MFECP package has a Vue of its own for development.
  resolve: { dedupe: ['vue'] },
  plugins: [vue()],
})
