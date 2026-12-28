// @vitest-environment happy-dom
import { CARD, type CardContract, testRemote } from '@poc/testing'
import { expect, it, vi } from 'vitest'
import { h, inject } from 'vue'
import { exposeVue } from '../src/remote.js'
import { Card, SERVER_HTML } from './card.js'

testRemote(exposeVue<CardContract>(Card, CARD), { serverHtml: SERVER_HTML })

it('installs plugins for every mount', async () => {
  const setup = vi.fn((app) => void app.provide('text', 'from a plugin'))
  const card = exposeVue<CardContract>({ setup: () => { const text = inject<string>('text'); return () => h('p', text) } }, { ...CARD, setup })
  for (let mounts = 1; mounts <= 2; mounts++) {
    const target = document.createElement('div')
    await card.mount(target, { props: { text: '' }, emit() {}, onError() {}, signal: new AbortController().signal })
    expect(target.innerHTML).toBe('<p text="">from a plugin</p>')
    expect(setup).toHaveBeenCalledTimes(mounts)
  }
})
