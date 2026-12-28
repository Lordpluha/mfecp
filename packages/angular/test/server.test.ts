import '@angular/compiler'
import { CARD, type CardContract, testServer } from '@poc/testing'
import { Component, inject, InjectionToken, makeStateKey, TransferState } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { exposeAngular } from '../dist/remote.server.js'
import { Card } from './card.js'

const card = exposeAngular<CardContract>(Card, CARD)
testServer(card, { ids: false })

describe('Angular server', () => {
  it('keeps markup that looks like a script inside of values', async () => {
    for (const text of ['<script', '<script>x</script>y', '</body>', '<style>p{}</style>']) {
      const html = await card.render({ text }, { id: 'a' })
      expect(/<button[^>]*>([^<]*)<\/button>/.exec(html)?.[1]).toBe(text.replaceAll('<', '&lt;').replaceAll('>', '&gt;'))
      expect(html).toMatch(/<\/test-card>$/)
    }
  })

  it('sends the styles of the component and nothing else of the page', async () => {
    const html = await card.render({ text: 'a' }, { id: 'a' })
    expect(html).toMatch(/^<style[^>]*>[^<]*color: ?red[^<]*<\/style><test-card/)
    expect(html).toContain('mfecp-Card')
    expect(html).not.toMatch(/<script|<body|<head/)
  })

  it('ignores unknown props, uses providers and falls back to a `div`', async () => {
    const TEXT = new InjectionToken<string>('text')
    class Provided {
      text = inject(TEXT)
    }
    const log = vi.spyOn(console, 'error')
    for (const selector of ['[provided]', 'test-provided[provided]', '[provided], test-provided']) {
      Component({ selector, template: '{{ text }}' })(Provided)
      const { render } = exposeAngular<CardContract>(Provided, { ...CARD, providers: [{ provide: TEXT, useValue: 'given' }] })
      expect(await render({ text: 'unknown' }, { id: 'a' })).toMatch(/^<div[^>]*>given<\/div>$/)
    }
    expect(log).not.toHaveBeenCalled()
    log.mockRestore()
  })

  it('leaves out the transferred state, but sends every stylesheet', async () => {
    class Stateful {
      constructor() {
        inject(TransferState).set(makeStateKey<string>('secret'), 'state')
      }
    }
    Component({ selector: 'test-stateful', template: '<p>a</p>', styles: ['p { color: red }', 'p { margin: 0 }'] })(Stateful)
    const html = await exposeAngular<CardContract>(Stateful, CARD).render({ text: '' }, { id: 'a' })
    expect(html).toMatch(/^<style[^>]*>[^<]*<\/style><style[^>]*>[^<]*<\/style><test-stateful/)
    expect(html).not.toMatch(/<script|secret/)
  })
})
