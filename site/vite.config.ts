import { defineConfig } from 'vite'
import { changes } from './changes.ts'

export default defineConfig({
  // GitHub Pages serves the site from the name of the repository.
  base: '/mfecp/',
  // A missing file has to be a 404 here too, not this page.
  appType: 'mpa',
  plugins: [changes()],
})
