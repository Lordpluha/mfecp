import type {
  AnyProps,
  Contract,
  EventHandlers,
  LoadOptions,
  MfecpError,
  RemoteReference,
} from '@lordpluha/mfecp-core'
import type { Component, ComponentInternals, Snippet } from 'svelte'
import Remote from './Remote.svelte'

export type { EventHandlers } from '@lordpluha/mfecp-core'

export interface RemoteSnippets {
  /** Shown on the server and until the remote has rendered. */
  fallback?: Snippet
  /** Shown when the remote fails to load, mount or render. */
  errorFallback?: Snippet<[error: MfecpError, retry: () => void]>
}

export type RemoteProps<C extends Contract> = C['props'] &
  EventHandlers<C> &
  RemoteSnippets & {
    /** Snippets cannot cross the boundary. */
    children?: never
  }

/**
 * Turns a remote component into a Svelte component with typed props and event handlers.
 * Call it at module scope. The server renders the `fallback` snippet.
 */
export function createRemoteComponent<C extends Contract>(
  reference: RemoteReference,
  options: LoadOptions = {},
): Component<RemoteProps<C>> {
  // A Svelte component is a function. `all` stays the live props object, so updates keep flowing.
  const component = (internals: ComponentInternals, all: RemoteProps<C>) =>
    Remote(internals, { reference, options, all: all as AnyProps })
  return component as Component<RemoteProps<C>>
}
