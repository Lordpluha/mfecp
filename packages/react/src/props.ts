import type { Contract } from '@lordpluha/mfecp-core'

/**
 * Events as React handler props: `addToCart` becomes `onAddToCart`.
 * Function-valued props named `on[A-Z]…` are therefore reserved for events.
 */
export type EventHandlers<C extends Contract> = {
  [K in keyof C['events'] & string as `on${Capitalize<K>}`]?: (payload: C['events'][K]) => void
}

export const handlerName = (event: string) => `on${event.charAt(0).toUpperCase()}${event.slice(1)}`

export const isHandler = (key: string, value: unknown) => /^on[A-Z]/.test(key) && typeof value === 'function'
