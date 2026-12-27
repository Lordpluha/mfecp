import { type Contract, PROTOCOL_VERSION, type RemoteComponent } from '@lordpluha/mfecp-core'
import { type ComponentType, type ReactNode, useLayoutEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { type EventHandlers, handlerName } from './props.js'

export type { EventHandlers } from './props.js'

/** Props a React component receives when it implements contract `C`. */
export type ContractProps<C extends Contract> = C['props'] & EventHandlers<C>

export interface ExposeOptions<C extends Contract> {
  name: string
  /** Every event of the contract. The type rejects a missing or unknown name. */
  events: Record<keyof C['events'] & string, true>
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

      const handlers = Object.fromEntries(
        eventNames.map((event) => [handlerName(event), (payload: never) => emit(event, payload)]),
      )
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
