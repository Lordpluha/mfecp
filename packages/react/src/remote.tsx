import {
  type Contract,
  type ContractProps,
  createHandlers,
  type EventNames,
  HYDRATES,
  PROTOCOL_VERSION,
  type RemoteComponent,
} from '@lordpluha/mfecp-core'
import type { ComponentType } from 'react'
import { createRoot, hydrateRoot, type Root } from 'react-dom/client'
import { createExposed } from './element.js'

export type { ContractProps, EventHandlers } from '@lordpluha/mfecp-core'

export interface ExposeOptions<C extends Contract> {
  name: string
  /** Every event of the contract. */
  events: EventNames<C>
}

/** Implements the MFECP component contract with an ordinary React component. */
export function exposeReact<C extends Contract>(
  Component: ComponentType<ContractProps<C>>,
  { name, events }: ExposeOptions<C>,
): RemoteComponent<C> {
  const eventNames = Object.keys(events) as Array<keyof C['events'] & string>
  return {
    protocol: PROTOCOL_VERSION,
    meta: { name, events: eventNames, hydrates: HYDRATES },
    async mount(target, { props, emit, onError, signal, hydrateId }) {
      const handlers = createHandlers(eventNames, emit)
      const committed = Promise.withResolvers<void>()
      const element = (next: C['props']) => createExposed(Component, { ...next, ...handlers }, committed.resolve)
      const options = {
        // Several React roots share the page, so `useId` needs a prefix of its own.
        identifierPrefix: `${hydrateId ?? `mfecp-${Math.random().toString(36).slice(2)}`}-`,
        onUncaughtError: onError,
      }
      const root: Root = hydrateId ? hydrateRoot(target, element(props), options) : createRoot(target, options)
      let unmounted: Promise<void> | undefined
      const unmount = () => {
        // Deferred: a host may dispose of us from inside our own render, where React forbids it.
        unmounted ??= Promise.resolve().then(() => root.unmount())
        return unmounted
      }
      // Covers a first render that throws or never commits: `mount` then never returns an instance.
      signal.addEventListener('abort', unmount, { once: true })

      const render = (next: C['props']) => {
        // Update after unmount would throw inside React; the host no longer cares.
        if (!unmounted) root.render(element(next))
      }
      if (!hydrateId) render(props)
      await committed.promise
      return { update: render, unmount }
    },
  }
}
