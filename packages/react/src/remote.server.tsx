import { type Contract, type ContractProps, type EventNames, PROTOCOL_VERSION, type ServerComponent } from '@lordpluha/mfecp-core'
import type { ComponentType } from 'react'
import { prerender } from 'react-dom/static.edge'
import { createExposed } from './element.js'

/** Server build of `exposeReact`, chosen by the package's export conditions. Waits for Suspense. */
export function exposeReact<C extends Contract>(
  Component: ComponentType<ContractProps<C>>,
  { name, events }: { name: string; events: EventNames<C> },
): ServerComponent<C> {
  return {
    protocol: PROTOCOL_VERSION,
    meta: { name, events: Object.keys(events) as Array<keyof C['events'] & string>, hydrates: true },
    async render(props, { id }) {
      const { prelude } = await prerender(createExposed(Component, props), {
        identifierPrefix: `${id}-`,
        // Never move finished content out of place: that needs inline scripts.
        progressiveChunkSize: Number.POSITIVE_INFINITY,
      })
      return new Response(prelude).text()
    },
  }
}
