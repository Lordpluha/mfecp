import { CARD, type CardContract, testServer } from '@poc/testing'
import { lazy, Suspense } from 'react'
import { expect, it } from 'vitest'
import { exposeReact } from '../src/remote.server.js'
import { Card, SERVER_HTML } from './card.js'

testServer(exposeReact<CardContract>(Card, CARD), { serverHtml: SERVER_HTML })

it('waits for Suspense and sends the content in place, without scripts', async () => {
  // Beyond the size at which React would send a boundary separately and move it with a script.
  const long = 'x'.repeat(20_000)
  const Lazy = lazy(async () => ({ default: () => <p>{long}</p> }))
  const { render } = exposeReact<CardContract>(
    () => (
      <Suspense fallback="loading">
        <Lazy />
      </Suspense>
    ),
    CARD,
  )
  const html = await render({ text: '' }, { id: 'a' })
  expect(html).toContain(`<p>${long}</p>`)
  expect(html).not.toMatch(/<script|loading|<template/)
})
