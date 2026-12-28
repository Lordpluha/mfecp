import { CARD, type CardContract, testServer } from '@poc/testing'
import { expect, it } from 'vitest'
import { h, inject } from 'vue'
import { exposeVue } from '../src/remote.server.js'
import { Card, SERVER_HTML } from './card.js'

testServer(exposeVue<CardContract>(Card, CARD), { serverHtml: SERVER_HTML })

it('installs plugins', async () => {
  const card = exposeVue<CardContract>(
    { setup: () => { const text = inject<string>('text'); return () => h('p', text) } },
    { ...CARD, setup: (app) => void app.provide('text', 'from a plugin') },
  )
  expect(await card.render({ text: '' }, { id: 'a' })).toBe('<p text>from a plugin</p>')
})
