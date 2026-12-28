import { type HostInput, testHost } from '@poc/testing'
import { flushSync, mount, unmount } from 'svelte'
import { createRemoteComponent, observeRemotes, preloadRemoteComponent } from '../src/host.js'
import Host from './Host.svelte'

testHost({
  async render(container, reference, options, input) {
    let update: (input: HostInput) => void = () => {}
    const Remote = createRemoteComponent(reference, options)
    const host = mount(Host, { target: container, props: { Remote, start: input, connect: (set) => void (update = set) } })
    flushSync()
    return {
      set(next) {
        update(next)
        flushSync()
      },
      unmount: () => unmount(host),
    }
  },
}, { observeRemotes, preloadRemoteComponent })
