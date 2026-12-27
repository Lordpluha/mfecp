import {
  type Contract,
  type EventNames,
  PROTOCOL_VERSION,
  type RemoteComponent,
} from '@lordpluha/mfecp-core'
import {
  APP_ID,
  createComponent,
  type EnvironmentProviders,
  ErrorHandler,
  type OutputRef,
  type Provider,
  provideZonelessChangeDetection,
  reflectComponentType,
  type Type,
} from '@angular/core'
import { createApplication } from '@angular/platform-browser'

export interface ExposeOptions<C extends Contract> {
  name: string
  /** Every event of the contract. */
  events: EventNames<C>
  /** Providers for the component, such as `provideHttpClient()`. Created anew for every mount. */
  providers?: Array<Provider | EnvironmentProviders>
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
    meta: { name, events: eventNames },
    async mount(target, { props, emit, onError, signal }) {
      let checkAfterError: (error: unknown) => void = onError
      const app = await createApplication({
        providers: [
          provideZonelessChangeDetection(),
          // Keeps the scoped styles of this app apart from those of an Angular host.
          { provide: APP_ID, useValue: `mfecp-${name}` },
          { provide: ErrorHandler, useValue: { handleError: (error: unknown) => checkAfterError(error) } },
          ...providers,
        ],
      })
      try {
        const element = document.createElement(reflectComponentType(component)?.selector.match(/^[\w-]+$/)?.[0] ?? 'div')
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

        target.append(element)
        app.attachView(ref.hostView)
        // Makes a failing first render reject `mount`.
        ref.changeDetectorRef.detectChanges()
        signal.throwIfAborted()
        return { update: setInputs, unmount: () => app.destroy() }
      } catch (error) {
        app.destroy()
        throw error
      }
    },
  }
}
