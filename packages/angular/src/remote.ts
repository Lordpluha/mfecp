import {
  type Contract,
  type EventNames,
  HYDRATES,
  type Instance,
  type MountContext,
  PROTOCOL_VERSION,
  type RemoteComponent,
} from '@lordpluha/mfecp-core'
import {
  APP_BOOTSTRAP_LISTENER,
  APP_ID,
  type ApplicationRef,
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
import { hydrationOf, STATE, withMarker } from './hydration.js'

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

  /** Mounts into `target`, or takes over the server's `rendered` element in it. */
  async function start(
    target: HTMLElement,
    { props, emit, onError, signal }: MountContext<C>,
    rendered: HTMLElement | null,
  ): Promise<Instance<C>> {
    let checkAfterError: (error: unknown) => void = onError
    const create = () =>
      createApplication({
        providers: [
          ...(HYDRATES && rendered ? hydrationOf(rendered) : []),
          provideZonelessChangeDetection(),
          // Keeps the scoped styles of this app apart from those of an Angular host.
          { provide: APP_ID, useValue: `mfecp-${name}` },
          { provide: ErrorHandler, useValue: { handleError: (error: unknown) => checkAfterError(error) } },
          ...providers,
        ],
      })
    let started: ApplicationRef | undefined
    try {
      const app = await (HYDRATES && rendered ? withMarker(create) : create())
      started = app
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
      // `bootstrap()` would do this, but it renders before the inputs are set. It ends the hydration: Angular
      // removes what it did not take over, and `HttpClient` stops answering from the server's state.
      if (HYDRATES && rendered) for (const listener of app.injector.get(APP_BOOTSTRAP_LISTENER)) listener(ref)
      signal.throwIfAborted()
      return { update: setInputs, unmount: () => app.destroy() }
    } catch (error) {
      // Whatever this application still reports does not concern a second attempt.
      checkAfterError = (late) => console.error(late)
      started?.destroy()
      throw error
    }
  }

  return {
    protocol: PROTOCOL_VERSION,
    meta: { name, events: eventNames, hydrates: HYDRATES },
    async mount(target, context) {
      const rendered = HYDRATES && context.hydrateId ? target.querySelector<HTMLElement>(`:scope > [${STATE}]`) : null
      if (rendered)
        try {
          return await start(target, context, rendered)
        } catch (error) {
          if (context.signal.aborted) throw error
          // The HTML was changed on its way, or this Angular cannot read it.
          console.warn(`${name}: cannot hydrate, rendering anew`, error)
        }
      target.replaceChildren()
      return start(target, context, null)
    },
  }
}
