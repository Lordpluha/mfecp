import { render } from 'svelte/server'
import { expect, it } from 'vitest'
import { createRemoteComponent } from '../src/host.js'
import Host from './Host.svelte'

it('renders the fallback or the given HTML on a server', async () => {
  const Remote = createRemoteComponent({ manifest: 'https://remote.test/manifest.json', name: 'Card' })
  const html = async (ssr?: object) => (await render(Host, { props: { Remote, start: { all: { n: 1 }, slots: true, ssr } } as never })).body
  const fallback = await html()
  expect(fallback).toContain('<i>loading</i>')
  expect(fallback).toMatch(/<div data-mfecp="Card" hidden/)
  const rendered = await html({ id: 'a', entry: 'e', markup: '<b>x</b>', props: {} })
  expect(rendered).not.toContain('loading')
  expect(rendered).toMatch(/<div data-mfecp="Card">[^/]*<b>x<\/b>/)
})
