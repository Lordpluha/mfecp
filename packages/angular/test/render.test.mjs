// Runs the built package on Node, where the export conditions pick the server build.
import '@angular/compiler'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Component, Input } from '@angular/core'
import { exposeAngular } from '@lordpluha/mfecp-angular/remote'

class Card {
  text = ''
}
Input()(Card.prototype, 'text')
Component({
  selector: 'test-card',
  template: '<a [title]="text">{{ text }}</a><p>after</p>',
  styles: 'p { color: red }',
})(Card)

const { render } = exposeAngular(Card, { name: 'Card', events: {} })

test('keeps markup that looks like a script inside of values', async () => {
  for (const text of ['<script', '<script>x</script>y', '</body>', '<style>p{}</style>']) {
    const html = await render({ text }, { id: 'a' })
    const [, title, content] = /title="([^"]*)"[^>]*>([^<]*)<\/a>/.exec(html) ?? []
    assert.equal(title?.replaceAll('&lt;', '<').replaceAll('&gt;', '>'), text)
    assert.equal(content, text.replaceAll('<', '&lt;').replaceAll('>', '&gt;'))
    assert.match(html, /<p[^>]*>after<\/p>/)
    assert.match(html, /<\/test-card>$/)
  }
})

test('sends the styles of the component and no scripts', async () => {
  const html = await render({ text: 'a' }, { id: 'a' })
  assert.match(html, /^<style[^>]*>[^<]*color: ?red/)
  assert.doesNotMatch(html, /<script|<body|<head/)
})
