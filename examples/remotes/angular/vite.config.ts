import { mfecp } from '@lordpluha/mfecp-vite'
import angular from '@analogjs/vite-plugin-angular'
import { defineConfig } from 'vite'

export default defineConfig({
  // Only for this workspace: the linked MFECP package has a Angular of its own for development.
  resolve: { dedupe: ['@angular/core', '@angular/common', '@angular/platform-browser', 'rxjs'] },
  // Angular libraries are only complete after its linker has processed them.
  ssr: { noExternal: [/^@angular\//, /mfecp-angular/] },
  plugins: [
    // Development styles would otherwise be requested from the host's origin.
    angular({ tsconfig: './tsconfig.json', externalizeStyles: false }),
    mfecp({
      name: 'reviews-angular',
      version: '0.1.0',
      exposes: { ReviewCard: './src/mfecp/ReviewCard.expose.ts', Questions: './src/mfecp/Questions.expose.ts' },
      server: '/api/mfecp',
      origin: 'http://localhost:4231',
    }),
  ],
})
