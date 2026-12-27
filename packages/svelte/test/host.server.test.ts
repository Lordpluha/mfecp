import { render } from 'svelte/server'
import { expect, it } from 'vitest'
import { createRemoteComponent } from '../src/host.js'
import Host from './Host.svelte'

it('renders the fallback or the given HTML on a server', async () => {
  const Remote = createRemoteComponent({ manifest: 'https://remote.test/manifest.json', name: 'Card' })
  const html = async (ssr?: object) => {
    const { body } = await render(Host, { props: { Remote, start: { all: { n: 1 }, slots: true, ssr } } as never })
    return body.replace(/<!--.*?-->/g, '').trim()
  }
  expect(await html()).toMatch(/^<i>loading<\/i>\s*<div data-mfecp="Card" hidden(?:="")?>\s*<\/div>$/)
  expect(await html({ id: 'a', entry: 'e', markup: '<b>x</b>', props: {} })).toMatch(/^<div data-mfecp="Card">\s*<b>x<\/b>\s*<\/div>$/)
})
