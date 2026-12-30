// @vitest-environment happy-dom
import '@angular/compiler'
import { CARD, type CardContract, testRemote } from '@poc/testing'
import { APP_BOOTSTRAP_LISTENER, Component, ErrorHandler, inject, InjectionToken, makeStateKey, TransferState } from '@angular/core'
import { afterEach, describe, expect, it, vi } from 'vitest'
// The build, because Angular's compiler has to process the sources.
import { exposeAngular } from '../dist/remote.js'
import { Card, SERVER_HTML } from './card.js'

testRemote(exposeAngular<CardContract>(Card, CARD), { ids: false, serverHtml: SERVER_HTML })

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

describe('hydration', () => {
  afterEach(() => vi.restoreAllMocks())

  async function hydrate(html: string, { component = Card as never, providers = [] as never[], signal = new AbortController().signal } = {}) {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const target = document.createElement('div')
    target.innerHTML = html
    const existing = target.querySelector('button')
    const [emit, onError] = [vi.fn(), vi.fn()]
    const remote = exposeAngular<CardContract>(component, { ...CARD, providers })
    const mounting = remote.mount(target, { props: { text: 'a' }, hydrateId: 's1', emit, onError, signal })
    await Promise.resolve(mounting).catch(() => {})
    return { target, existing, emit, onError, warn, mounting }
  }
  const isNew = ({ target, existing, emit }: Awaited<ReturnType<typeof hydrate>>) => {
    expect(target.querySelectorAll('button')).toHaveLength(1)
    expect(target.querySelector('button')).not.toBe(existing)
    target.querySelector('button')!.click()
    expect(emit).toHaveBeenCalledExactlyOnceWith('rate', 5)
  }

  it.each([
    ['state', SERVER_HTML.replace('{&quot;', '{')],
    ['structure', SERVER_HTML.replace(/<button.*<\/button>/, '')],
  ])('renders anew if the %s of the HTML is damaged', async (_name, html) => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const result = await hydrate(html)
    isNew(result)
    expect(result.warn).toHaveBeenCalledExactlyOnceWith('Card: cannot hydrate, rendering anew', expect.any(Error))
    expect(result.onError).not.toHaveBeenCalled()
  })

  it('replaces HTML without a state', async () => {
    const result = await hydrate('<test-card><button>old</button></test-card>')
    isNew(result)
    expect(result.warn).not.toHaveBeenCalled()
  })

  it('renders anew if Angular looks for another marker one day', async () => {
    vi.spyOn(document, 'createComment').mockImplementationOnce(() => new Comment('other'))
    const result = await hydrate(SERVER_HTML)
    isNew(result)
    expect(result.warn).toHaveBeenCalledExactlyOnceWith(expect.any(String), expect.objectContaining({ message: expect.stringContaining('NG0507') }))
    expect(result.onError).not.toHaveBeenCalled()
  })

  it('leaves nothing of its own in the page', async () => {
    const before = document.body.innerHTML
    const { target } = await hydrate(SERVER_HTML)
    expect(document.body.innerHTML).toBe(before)
    expect(target.innerHTML).not.toContain('data-mfecp-state')
  })

  it('touches neither the page nor the place of the element without need', async () => {
    const comment = vi.spyOn(document, 'createComment')
    await hydrate('')
    expect(comment).not.toHaveBeenCalledWith('nghm')
    const { target } = await hydrate(`${SERVER_HTML}<i></i>`)
    expect(comment).toHaveBeenCalledWith('nghm')
    expect(target.lastElementChild?.localName).toBe('i')
  })

  it('does not try again if the host has gone', async () => {
    const { mounting, warn, target } = await hydrate(SERVER_HTML, { signal: AbortSignal.abort(new Error('gone')) })
    await expect(mounting).rejects.toThrow('gone')
    expect(warn).not.toHaveBeenCalled()
    expect(target.querySelector('button')).toBeNull()
  })

  it('gives the state of the server to the component, and ends the hydration once', async () => {
    let state: unknown
    class Stateful {
      constructor() {
        state = inject(TransferState).get(makeStateKey('reviews'), 'nothing')
      }
    }
    Component({ selector: 'test-card', template: '' })(Stateful)
    const listener = vi.fn()
    const options = { component: Stateful as never, providers: [{ provide: APP_BOOTSTRAP_LISTENER, multi: true, useValue: listener }] as never[] }
    const html = '<test-card ngh="0" data-mfecp-state="{&quot;__nghData__&quot;:[{}],&quot;reviews&quot;:7}"></test-card>'
    const { warn } = await hydrate(html, options)
    expect(state).toBe(7)
    expect(listener).toHaveBeenCalledOnce()
    expect(warn).not.toHaveBeenCalled()
    await hydrate('', options)
    expect(state).toBe('nothing')
    expect(listener).toHaveBeenCalledOnce()
  })

  it('does not let a failed attempt report errors later', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const handlers: ErrorHandler[] = []
    class Flaky {
      constructor() {
        handlers.push(inject(ErrorHandler))
        if (handlers.length === 1) throw new Error('first')
      }
    }
    Component({ selector: 'test-card', template: 'fine' })(Flaky)
    const { target, onError } = await hydrate(SERVER_HTML, { component: Flaky as never })
    expect(target.textContent).toBe('fine')
    const late = new Error('late')
    handlers[0]!.handleError(late)
    expect(log).toHaveBeenCalledWith(late)
    expect(onError).not.toHaveBeenCalled()
  })
})
