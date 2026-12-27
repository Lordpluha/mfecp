import { mergeApplicationConfig } from '@angular/core'
import { type BootstrapContext, bootstrapApplication } from '@angular/platform-browser'
import { provideServerRendering, RenderMode, withRoutes } from '@angular/ssr'
import { STATIC_REMOTES } from '@poc/contract'
import { App } from './app/app'
import { config } from './app/config'

const serverConfig = mergeApplicationConfig(config, {
  providers: [provideServerRendering(
      withRoutes([
        {
          path: 'ssg/:remote',
          renderMode: RenderMode.Prerender,
          getPrerenderParams: async () => STATIC_REMOTES.map((remote) => ({ remote })),
        },
        { path: '**', renderMode: RenderMode.Server },
      ]),
    )],
})

export default (context: BootstrapContext) => bootstrapApplication(App, serverConfig, context)
