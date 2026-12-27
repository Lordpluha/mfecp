import type { Contract } from './contract.js'

/**
 * Events as handler props: `addToCart` becomes `onAddToCart`.
 * Function-valued props named `on[A-Z]…` are therefore reserved for events.
 */
export type EventHandlers<C extends Contract> = {
  [K in keyof C['events'] & string as `on${Capitalize<K>}`]?: (payload: C['events'][K]) => void
}

/** Props of a component that implements contract `C` in a framework with handler props. */
export type ContractProps<C extends Contract> = C['props'] & EventHandlers<C>

/** Runtime list of every event of the contract. The type rejects a missing or unknown name. */
export type EventNames<C extends Contract> = Record<keyof C['events'] & string, true>

export type AnyProps = Record<string, unknown>

export const handlerName = (event: string) => `on${event.charAt(0).toUpperCase()}${event.slice(1)}`

/** Separates contract props from event handlers. */
export function splitProps(all: AnyProps): { props: AnyProps; handlers: AnyProps } {
  const props: AnyProps = {}
  const handlers: AnyProps = {}
  for (const [key, value] of Object.entries(all)) {
    const isHandler = /^on[A-Z]/.test(key) && typeof value === 'function'
    ;(isHandler ? handlers : props)[key] = value
  }
  return { props, handlers }
}

export function shallowEqual(a: AnyProps, b: AnyProps): boolean {
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length && keys.every((key) => Object.hasOwn(b, key) && Object.is(a[key], b[key]))
}

/** Handler props that forward to `emit`, for the remote side. */
export function createHandlers(events: readonly string[], emit: (event: never, payload: never) => void): AnyProps {
  return Object.fromEntries(
    events.map((event) => [handlerName(event), (payload: unknown) => emit(event as never, payload as never)]),
  )
}
