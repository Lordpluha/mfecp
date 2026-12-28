// @vitest-environment happy-dom
// Vue names the source of an error only in development. In production it is a number in a link.
import { CARD, type CardContract, testRemote } from '@poc/testing'
import { expect, it, vi } from 'vitest'
import { createApp, h } from 'vue'
import { exposeVue } from '../src/remote.js'
import { Card, SERVER_HTML } from './card.js'

// One file without dependencies, which would choose their own build.
// @ts-expect-error: this build has no types.
vi.mock('vue', () => import('vue/dist/vue.runtime.esm-browser.prod.js'))

it('runs the production build of Vue', () => {
  const app = createApp({ render: () => h('i', { onClick: () => { throw new Error('test') } }) })
  let source = ''
  app.config.errorHandler = (_error, _instance, info) => void (source = info)
  const target = document.createElement('div')
  app.mount(target)
  target.querySelector('i')!.click()
  expect(source).toMatch(/^https:/)
})

testRemote(exposeVue<CardContract>(Card, CARD), { serverHtml: SERVER_HTML })
