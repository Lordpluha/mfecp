import { type Contract, PROTOCOL_VERSION, type RemoteComponent } from '@lordpluha/mfecp-core'

export const expose = <C extends Contract>(): RemoteComponent<C> => ({
  protocol: PROTOCOL_VERSION,
  meta: { name: 'Card', events: [] },
  mount: () => ({ update() {}, unmount() {} }),
})
