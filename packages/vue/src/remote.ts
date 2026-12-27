import {
  type Contract,
  createHandlers,
  type EventNames,
  HYDRATES,
  PROTOCOL_VERSION,
  type RemoteComponent,
} from '@lordpluha/mfecp-core'
import { type App, type Component, createApp, createSSRApp, h, shallowRef } from 'vue'

export interface ExposeOptions<C extends Contract> {
  name: string
  /** Every event of the contract. */
  events: EventNames<C>
  /** Installs plugins, such as Pinia or i18n. Runs for every mount and every server render. */
  setup?: (app: App) => void
}

// Vue reports the source as text in development and as a numbered link in production.
const isEventHandlerError = (info: string) => /event handler/.test(info) || /#runtime-[56]$/.test(info)

/**
 * Implements the MFECP component contract with an ordinary Vue component.
 * The component declares contract props with `defineProps` and events with `defineEmits`.
 */
export function exposeVue<C extends Contract>(
  component: Component,
  { name, events, setup }: ExposeOptions<C>,
): RemoteComponent<C> {
  const eventNames = Object.keys(events) as Array<keyof C['events'] & string>
  return {
    protocol: PROTOCOL_VERSION,
    meta: { name, events: eventNames, hydrates: HYDRATES },
    mount(target, { props, emit, onError, hydrateId }) {
      const current = shallowRef<C['props']>(props)
      const handlers = createHandlers(eventNames, emit)
      const create = HYDRATES && hydrateId ? createSSRApp : createApp
      const app = create({ name: `Mfecp${name}`, render: () => h(component, { ...current.value, ...handlers }) })
      // Several Vue apps share the page, so `useId` needs a prefix of its own.
      app.config.idPrefix = hydrateId ?? `mfecp-${Math.random().toString(36).slice(2)}`
      app.config.errorHandler = (error, _instance, info) => {
        // A failed click leaves the component intact. Anything else may have left it half rendered.
        if (isEventHandlerError(info)) console.error(error)
        else onError(error)
      }
      setup?.(app)
      app.mount(target)
      return {
        update: (next) => {
          current.value = next
        },
        unmount: () => app.unmount(),
      }
    },
  }
}
