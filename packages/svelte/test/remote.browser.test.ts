import { CARD, type CardContract, testRemote } from '@poc/testing'
import { expect, it, vi } from 'vitest'
import { exposeSvelte } from '../src/remote.js'
import Card from './Card.svelte'
import Effect from './Effect.svelte'
import { SERVER_HTML } from './html.js'

testRemote(exposeSvelte<CardContract>(Card, CARD), {
  // Svelte counts on `window`, so ids differ also between copies of Svelte.
  ids: /^c\d+$/,
  serverHtml: SERVER_HTML,
})

it('has run its effects when `mount` returns', () => {
  const emit = vi.fn()
  exposeSvelte<CardContract>(Effect, CARD).mount(document.createElement('div'), {
    props: { text: '' },
    emit,
    onError() {},
    signal: new AbortController().signal,
  })
  expect(emit).toHaveBeenCalledExactlyOnceWith('rate', 1)
})
