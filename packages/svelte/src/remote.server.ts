import { type Contract, type ContractProps, type EventNames, PROTOCOL_VERSION, type ServerComponent } from '@lordpluha/mfecp-core'
import type { Component } from 'svelte'
import { render } from 'svelte/server'
import Root from './Root.svelte'

/** Server build of `exposeSvelte`, chosen by the package's export conditions. */
export function exposeSvelte<C extends Contract>(
  component: Component<ContractProps<C>>,
  { name, events }: { name: string; events: EventNames<C> },
): ServerComponent<C> {
  return {
    protocol: PROTOCOL_VERSION,
    meta: { name, events: Object.keys(events) as Array<keyof C['events'] & string>, hydrates: true },
    async render(props, { id }) {
      const { body } = await render(Root, {
        props: { component, initial: props as Record<string, unknown>, handlers: {}, onError: () => {}, connect: () => {} },
        idPrefix: id,
      })
      return body
    },
  }
}
