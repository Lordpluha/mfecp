import {
  type Contract,
  type ContractProps,
  createHandlers,
  type EventNames,
  PROTOCOL_VERSION,
  type RemoteComponent,
} from '@lordpluha/mfecp-core'
import { type ComponentType, type ReactNode, useLayoutEffect } from 'react'
import { createRoot } from 'react-dom/client'

export type { ContractProps, EventHandlers } from '@lordpluha/mfecp-core'

export interface ExposeOptions<C extends Contract> {
  name: string
  /** Every event of the contract. */
  events: EventNames<C>
}

function Committed({ onCommit, children }: { onCommit: () => void; children: ReactNode }) {
  useLayoutEffect(onCommit, [onCommit])
  return children
}

/** Implements the MFECP component contract with an ordinary React component. */
export function exposeReact<C extends Contract>(
  Component: ComponentType<ContractProps<C>>,
  { name, events }: ExposeOptions<C>,
): RemoteComponent<C> {
  const eventNames = Object.keys(events) as Array<keyof C['events'] & string>
  return {
    protocol: PROTOCOL_VERSION,
    meta: { name, events: eventNames },
    async mount(target, { props, emit, onError, signal }) {
      const root = createRoot(target, {
        // Several React roots share the page, so `useId` needs a prefix of its own.
        identifierPrefix: `mfecp-${Math.random().toString(36).slice(2)}-`,
        onUncaughtError: onError,
      })
      let unmounted: Promise<void> | undefined
      const unmount = () => {
        // Deferred: a host may dispose of us from inside our own render, where React forbids it.
        unmounted ??= Promise.resolve().then(() => root.unmount())
        return unmounted
      }
      // Covers a first render that throws or never commits: `mount` then never returns an instance.
      signal.addEventListener('abort', unmount, { once: true })

      const handlers = createHandlers(eventNames, emit)
      const committed = Promise.withResolvers<void>()
      const render = (next: C['props']) => {
        // Update after unmount would throw inside React; the host no longer cares.
        if (unmounted) return
        root.render(
          <Committed onCommit={committed.resolve}>
            <Component {...({ ...next, ...handlers } as ContractProps<C>)} />
          </Committed>,
        )
      }
      render(props)
      await committed.promise
      return { update: render, unmount }
    },
  }
}
