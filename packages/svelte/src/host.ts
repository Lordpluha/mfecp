import type {
  AnyProps,
  Contract,
  EventHandlers,
  LoadOptions,
  MfecpError,
  RemoteReference,
  ServerRendered,
} from '@lordpluha/mfecp-core'
import type { Component, ComponentInternals, Snippet } from 'svelte'
import Remote from './Remote.svelte'

export { type EventHandlers, type MountReport, observeRemotes, preloadRemoteComponent, type ServerRendered } from '@lordpluha/mfecp-core'

export interface RemoteSnippets {
  /** Result of `renderRemoteComponent`. Read once, on creation. */
  ssr?: ServerRendered
  /** Shown until the remote has rendered, unless `ssr` is given. */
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
 * Call it at module scope. The server renders `ssr` if given, and the `fallback` snippet otherwise.
 */
export function createRemoteComponent<C extends Contract>(
  reference: RemoteReference<C>,
  options: LoadOptions = {},
): Component<RemoteProps<C>> {
  // A Svelte component is a function. `all` stays the live props object, so updates keep flowing.
  const component = (internals: ComponentInternals, all: RemoteProps<C>) =>
    Remote(internals, { reference, options, all: all as AnyProps })
  return component as Component<RemoteProps<C>>
}
