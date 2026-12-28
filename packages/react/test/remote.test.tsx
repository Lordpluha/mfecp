// @vitest-environment happy-dom
import { CARD, type CardContract, testRemote } from '@poc/testing'
import { expect, it, vi } from 'vitest'
import { exposeReact } from '../src/remote.js'
import { Card, SERVER_HTML } from './card.js'

testRemote(exposeReact<CardContract>(Card, CARD), { serverHtml: SERVER_HTML })

it('stops when the host gives up, also after `mount`', async () => {
  const target = document.createElement('div')
  const controller = new AbortController()
  await exposeReact<CardContract>(Card, CARD).mount(target, { props: { text: 'a' }, emit() {}, onError() {}, signal: controller.signal })
  expect(target.childElementCount).toBe(1)
  controller.abort()
  await vi.waitFor(() => expect(target.childElementCount).toBe(0))
})
