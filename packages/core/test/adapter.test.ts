import { expect, it } from 'vitest'
import { createHandlers, shallowEqual, splitProps } from '../src/index.js'

it('treats only functions named on[A-Z] as handlers', () => {
  const onRate = () => {}
  const format = () => {}
  const renderonX = () => {}
  expect(splitProps({ onRate, format, renderonX, onSale: true, once: 1 })).toEqual({
    props: { format, renderonX, onSale: true, once: 1 },
    handlers: { onRate },
  })
})

it('compares props by key and identity', () => {
  expect(shallowEqual({ a: 1 }, { a: 1 })).toBe(true)
  expect(shallowEqual({ a: undefined }, { b: undefined })).toBe(false)
  expect(shallowEqual({ a: 1 }, { a: 1, b: 2 })).toBe(false)
  expect(shallowEqual({ a: 1, b: 2 }, { a: 1, b: 3 })).toBe(false)
  expect(shallowEqual({ a: {} }, { a: {} })).toBe(false)
})

it('forwards handler calls to emit', () => {
  const calls: unknown[] = []
  const handlers = createHandlers(['addToCart'], (...args) => calls.push(args))
  ;(handlers.onAddToCart as (payload: unknown) => void)({ n: 1 })
  expect(calls).toEqual([['addToCart', { n: 1 }]])
})
