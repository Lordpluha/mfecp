import { type EnvironmentProviders, makeStateKey, type Provider, TransferState } from '@angular/core'
import { provideClientHydration, withNoIncrementalHydration } from '@angular/platform-browser'

/** Holds Angular's `TransferState`, for which a page has a `<script>`. The protocol allows no scripts. */
export const STATE = 'data-mfecp-state'

/** For the server and the browser. Incremental hydration needs a script of its own. */
export const provideHydration = () => provideClientHydration(withNoIncrementalHydration())

/** Lets Angular take over `element` with its own state, instead of looking for the state of a page. */
export function hydrationOf(element: HTMLElement): Array<Provider | EnvironmentProviders> {
  const state = new TransferState()
  const values = JSON.parse(element.getAttribute(STATE)!) as Record<string, unknown>
  element.removeAttribute(STATE)
  for (const [key, value] of Object.entries(values)) state.set(makeStateKey(key), value)
  return [provideHydration(), { provide: TransferState, useValue: state }]
}

/**
 * Angular looks for this comment when an application starts, to notice pages that lost their comments on the
 * way. The page belongs to the host, so it is there only for that moment. If Angular ever looks for something
 * else, hydration fails and the component is rendered anew.
 */
export async function withMarker<T>(start: () => Promise<T>): Promise<T> {
  const marker = document.createComment('nghm')
  document.body.append(marker)
  try {
    return await start()
  } finally {
    marker.remove()
  }
}
