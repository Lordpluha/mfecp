import {
  type Contract,
  type EventNames,
  PROTOCOL_VERSION,
  type RemoteComponent,
} from '@lordpluha/mfecp-core'
import {
  APP_ID,
  type ApplicationRef,
  createComponent,
  type EnvironmentProviders,
  ErrorHandler,
  makeStateKey,
  type OutputRef,
  type Provider,
  provideZonelessChangeDetection,
  reflectComponentType,
  TransferState,
  type Type,
} from '@angular/core'
import { createApplication, provideClientHydration, withNoHttpTransferCache, withNoIncrementalHydration } from '@angular/platform-browser'
import { STATE } from './hydration.js'

export interface ExposeOptions<C extends Contract> {
  name: string
  /** Every event of the contract. */
  events: EventNames<C>
  /** Providers for the component, such as `provideHttpClient()`. Created anew for every mount. */
  providers?: Array<Provider | EnvironmentProviders>
}

/** Lets Angular take over `element` instead of looking for the state of a whole page. */
function hydrationOf(element: HTMLElement) {
  const state = new TransferState()
  for (const [key, value] of Object.entries(JSON.parse(element.getAttribute(STATE)!))) state.set(makeStateKey(key), value)
  element.removeAttribute(STATE)
  return [provideClientHydration(withNoHttpTransferCache(), withNoIncrementalHydration()), { provide: TransferState, useValue: state }]
}

/** Angular refuses to hydrate a page without this comment, by which it notices HTML that was minified on the way. */
async function withMarker<T>(run: () => Promise<T>): Promise<T> {
  const marker = document.createComment('nghm')
  document.body.append(marker)
  try {
    return await run()
  } finally {
    marker.remove()
  }
}

/**
 * Implements the MFECP component contract with an ordinary standalone Angular component.
 * Contract props are inputs and contract events are outputs of the same names. Runs without Zone.js.
 */
export function exposeAngular<C extends Contract>(
  component: Type<unknown>,
  { name, events, providers = [] }: ExposeOptions<C>,
): RemoteComponent<C> {
  const eventNames = Object.keys(events) as Array<keyof C['events'] & string>
  return {
    protocol: PROTOCOL_VERSION,
    meta: { name, events: eventNames, hydrates: true },
    async mount(target, context) {
      const { props, hydrateId, emit, onError, signal } = context
      const rendered = hydrateId ? target.querySelector<HTMLElement>(`:scope > [${STATE}]`) : null
      let checkAfterError: (error: unknown) => void = onError
      const create = () => createApplication({
        providers: [
          ...(rendered ? hydrationOf(rendered) : []),
          provideZonelessChangeDetection(),
          // Keeps the scoped styles of this app apart from those of an Angular host.
          { provide: APP_ID, useValue: `mfecp-${name}` },
          { provide: ErrorHandler, useValue: { handleError: (error: unknown) => checkAfterError(error) } },
          ...providers,
        ],
      })
      let app: ApplicationRef | undefined
      try {
        app = await (rendered ? withMarker(create) : create())
        const running = app
        const element = rendered ?? document.createElement(reflectComponentType(component)?.selector.match(/^[\w-]+$/)?.[0] ?? 'div')
        const ref = createComponent(component, { environmentInjector: app.injector, hostElement: element })
        const inputs = new Set(reflectComponentType(component)?.inputs.map((input) => input.templateName))

        let current: Record<string, unknown> = {}
        const setInputs = (next: C['props']) => {
          const values = next as Record<string, unknown>
          for (const key of new Set([...Object.keys(current), ...Object.keys(values)])) {
            // An unknown prop is most likely a newer host. Angular would throw on it.
            if (inputs.has(key) && !Object.is(current[key], values[key])) ref.setInput(key, values[key])
          }
          current = values
        }
        setInputs(props)

        const instance = ref.instance as Record<string, OutputRef<never> | undefined>
        for (const event of eventNames) instance[event]?.subscribe((payload) => emit(event, payload))

        // Angular reports listener and render errors alike. A component that still renders has
        // only had a failed listener, and stays.
        checkAfterError = (error) => {
          try {
            ref.changeDetectorRef.detectChanges()
          } catch (renderError) {
            return onError(renderError)
          }
          console.error(error)
        }

        if (!rendered) target.append(element)
        app.attachView(ref.hostView)
        // Makes a failing first render reject `mount`.
        ref.changeDetectorRef.detectChanges()
        signal.throwIfAborted()
        return { update: setInputs, unmount: () => running.destroy() }
      } catch (error) {
        app?.destroy()
        if (!rendered || signal.aborted) throw error
        // The HTML has been changed on its way, or Angular cannot read it. Start from nothing.
        console.warn(error)
        target.replaceChildren()
        const { hydrateId: _, ...fresh } = context
        return this.mount(target, fresh)
      }
    },
  }
}
