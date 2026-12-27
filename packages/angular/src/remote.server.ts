import { type Contract, PROTOCOL_VERSION, type ServerComponent } from '@lordpluha/mfecp-core'
import {
  APP_ID,
  createComponent,
  DOCUMENT,
  ErrorHandler,
  provideZonelessChangeDetection,
  reflectComponentType,
  type Type,
} from '@angular/core'
import { createApplication } from '@angular/platform-browser'
import { provideServerRendering, renderApplication } from '@angular/platform-server'
import type { ExposeOptions } from './remote.js'

/**
 * Server build of `exposeAngular`, chosen by the package's export conditions.
 * Angular hydrates only what it bootstrapped itself, so the browser replaces this HTML.
 */
export function exposeAngular<C extends Contract>(
  component: Type<unknown>,
  { name, events, providers = [] }: ExposeOptions<C>,
): ServerComponent<C> {
  return {
    protocol: PROTOCOL_VERSION,
    meta: { name, events: Object.keys(events) as Array<keyof C['events'] & string> },
    async render(props) {
      let failure: { error: unknown } | undefined
      const page = await renderApplication(
        async (context) => {
          const app = await createApplication(
            {
              providers: [
                provideServerRendering(),
                provideZonelessChangeDetection(),
                { provide: APP_ID, useValue: `mfecp-${name}` },
                { provide: ErrorHandler, useValue: { handleError: (error: unknown) => (failure ??= { error }) } },
                ...providers,
              ],
            },
            context,
          )
          const document = app.injector.get(DOCUMENT)
          const mirror = reflectComponentType(component)
          const element = document.createElement(mirror?.selector.match(/^[\w-]+$/)?.[0] ?? 'div')
          document.body.appendChild(element)
          const ref = createComponent(component, { environmentInjector: app.injector, hostElement: element })
          const inputs = new Set(mirror?.inputs.map((input) => input.templateName))
          for (const [key, value] of Object.entries(props)) if (inputs.has(key)) ref.setInput(key, value)
          app.attachView(ref.hostView)
          return app
        },
        { document: '<!doctype html><html><head></head><body></body></html>', url: '/' },
      )
      if (failure) throw failure.error
      // The page is Angular's own output: scoped styles in the head, the component in the body.
      const styles = page.match(/<style[^>]*>[\s\S]*?<\/style>/g) ?? []
      const body = page.slice(page.indexOf('>', page.indexOf('<body')) + 1, page.lastIndexOf('</body>'))
      return styles.join('') + body.replace(/<script[\s\S]*?<\/script>/g, '')
    },
  }
}
