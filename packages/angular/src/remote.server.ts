import { type Contract, PROTOCOL_VERSION, type ServerComponent } from '@lordpluha/mfecp-core'
import {
  APP_ID,
  createComponent,
  DOCUMENT,
  ErrorHandler,
  provideZonelessChangeDetection,
  reflectComponentType,
  TransferState,
  type Type,
} from '@angular/core'
import { createApplication, provideClientHydration, withNoHttpTransferCache, withNoIncrementalHydration } from '@angular/platform-browser'
import { BEFORE_APP_SERIALIZED, provideServerRendering, renderApplication } from '@angular/platform-server'
import { STATE } from './hydration.js'
import type { ExposeOptions } from './remote.js'

/**
 * Server build of `exposeAngular`, chosen by the package's export conditions.
 */
export function exposeAngular<C extends Contract>(
  component: Type<unknown>,
  { name, events, providers = [] }: ExposeOptions<C>,
): ServerComponent<C> {
  return {
    protocol: PROTOCOL_VERSION,
    meta: { name, events: Object.keys(events) as Array<keyof C['events'] & string>, hydrates: true },
    async render(props) {
      let failure: { error: unknown } | undefined
      let html = ''
      await renderApplication(
        async (context) => {
          const app = await createApplication(
            {
              providers: [
                provideServerRendering(),
                provideClientHydration(withNoHttpTransferCache(), withNoIncrementalHydration()),
                provideZonelessChangeDetection(),
                { provide: APP_ID, useValue: `mfecp-${name}` },
                { provide: ErrorHandler, useValue: { handleError: (error: unknown) => (failure ??= { error }) } },
                ...providers,
                {
                  // The page is complete now. Take the scoped styles from its head and the component from its
                  // body, without the scripts that would start an Angular application.
                  provide: BEFORE_APP_SERIALIZED,
                  multi: true,
                  useFactory: (document: Document, state: TransferState) => () => {
                    for (const script of Array.from(document.body.querySelectorAll('script'))) script.remove()
                    const styles = Array.from(document.head.querySelectorAll('style'), (style) => style.outerHTML)
                    const element = document.body.firstElementChild!
                    element.setAttribute(STATE, state.toJson())
                    html = styles.join('') + element.outerHTML
                  },
                  deps: [DOCUMENT, TransferState],
                },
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
      return html
    },
  }
}
