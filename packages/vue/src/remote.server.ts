import { type Contract, PROTOCOL_VERSION, type ServerComponent } from '@lordpluha/mfecp-core'
import { type Component, createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import type { ExposeOptions } from './remote.js'

/** Server build of `exposeVue`, chosen by the package's export conditions. */
export function exposeVue<C extends Contract>(
  component: Component,
  { name, events, setup }: ExposeOptions<C>,
): ServerComponent<C> {
  return {
    protocol: PROTOCOL_VERSION,
    meta: { name, events: Object.keys(events) as Array<keyof C['events'] & string>, hydrates: true },
    render(props, { id }) {
      const app = createSSRApp({ name: `Mfecp${name}`, render: () => h(component, { ...props }) })
      app.config.idPrefix = id
      setup?.(app)
      return renderToString(app)
    },
  }
}
