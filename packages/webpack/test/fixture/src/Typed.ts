import type { RemoteComponent } from '@lordpluha/mfecp-core'

const typed: RemoteComponent<{ props: { text: string }; events: {} }> = {
  protocol: '0.1',
  meta: { name: 'Typed', events: [] },
  mount: () => ({ update() {}, unmount() {} }),
}
export default typed
