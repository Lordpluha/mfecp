// @vitest-environment happy-dom
import '@angular/compiler'
import { CARD, type CardContract, testRemote } from '@poc/testing'
import { Component, inject, InjectionToken } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
// The build, because Angular's compiler has to process the sources.
import { exposeAngular } from '../dist/remote.js'
import { Card } from './card.js'

testRemote(exposeAngular<CardContract>(Card, CARD), { ids: false })

describe('Angular remote', () => {
  const context = () => ({ props: { text: 'a' }, emit: vi.fn(), onError: vi.fn(), signal: new AbortController().signal })

  it('creates the element of the selector, or a `div`', async () => {
    const target = document.createElement('div')
    await exposeAngular<CardContract>(Card, CARD).mount(target, context())
    expect(target.firstElementChild?.localName).toBe('test-card')

    for (const selector of ['[plain]', 'test-plain[plain]', '[plain], test-plain']) {
      class Plain {}
      Component({ selector, template: 'plain' })(Plain)
      const other = document.createElement('div')
      await exposeAngular<CardContract>(Plain, CARD).mount(other, context())
      expect(other.firstElementChild?.localName).toBe('div')
      expect(other.textContent).toBe('plain')
    }
  })

  it('ignores props that the component does not know', async () => {
    const target = document.createElement('div')
    const log = vi.spyOn(console, 'error')
    const props = { text: 'a', newer: 1 }
    const instance = await exposeAngular<CardContract>(Card, CARD).mount(target, { ...context(), props })
    await instance.update({ text: 'b', newer: 2 } as never)
    await vi.waitFor(() => expect(target.textContent).toBe('b'))
    expect(log).not.toHaveBeenCalled()
    log.mockRestore()
  })

  it('resets a prop that the host no longer sends', async () => {
    const target = document.createElement('div')
    const instance = await exposeAngular<CardContract>(Card, CARD).mount(target, context())
    await instance.update({} as never)
    await vi.waitFor(() => expect(target.textContent).toBe(''))
  })

  it('uses the given providers', async () => {
    const TEXT = new InjectionToken<string>('text')
    class Provided {
      text = inject(TEXT)
    }
    Component({ selector: 'test-provided', template: '{{ text }}' })(Provided)
    const target = document.createElement('div')
    await exposeAngular<CardContract>(Provided, { ...CARD, providers: [{ provide: TEXT, useValue: 'given' }] }).mount(target, context())
    expect(target.textContent).toBe('given')
  })

  it('leaves nothing behind if it was aborted while it started', async () => {
    const target = document.createElement('div')
    await expect(
      exposeAngular<CardContract>(Card, CARD).mount(target, { ...context(), signal: AbortSignal.abort(new Error('gone')) }),
    ).rejects.toThrow('gone')
    expect(target.childElementCount).toBe(0)
  })
})
