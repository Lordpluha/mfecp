import {
  type AnyProps,
  type Contract,
  type ContractProps,
  createHandlers,
  type EventNames,
  HYDRATES,
  PROTOCOL_VERSION,
  type RemoteComponent,
} from '@lordpluha/mfecp-core'
import { type Component, flushSync, hydrate, mount, unmount } from 'svelte'
import Root from './Root.svelte'

export type { ContractProps, EventHandlers } from '@lordpluha/mfecp-core'

export interface ExposeOptions<C extends Contract> {
  name: string
  /** Every event of the contract. */
  events: EventNames<C>
}

/** Implements the MFECP component contract with an ordinary Svelte 5 component. */
export function exposeSvelte<C extends Contract>(
  component: Component<ContractProps<C>>,
  { name, events }: ExposeOptions<C>,
): RemoteComponent<C> {
  const eventNames = Object.keys(events) as Array<keyof C['events'] & string>
  return {
    protocol: PROTOCOL_VERSION,
    meta: { name, events: eventNames, hydrates: HYDRATES },
    mount(target, { props, emit, onError, hydrateId }) {
      let update: (props: AnyProps) => void = () => {}
      const root = (HYDRATES && hydrateId ? hydrate : mount)(Root, {
        target,
        props: {
          component,
          initial: props as AnyProps,
          handlers: createHandlers(eventNames, emit),
          onError,
          connect: (setter: typeof update) => {
            update = setter
          },
        },
      })
      // Runs effects now, so that the component is complete when `mount` returns.
      flushSync()
      return {
        update: (next) => update(next as AnyProps),
        unmount: () => unmount(root),
      }
    },
  }
}
