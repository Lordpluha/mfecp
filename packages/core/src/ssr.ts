import type { Contract } from './contract.js'

/** Server-rendered remote component. Plain JSON, so any framework can pass it from server to browser. */
export interface ServerRendered<C extends Contract = Contract> {
  id: string
  /** Module that belongs to this HTML. A page may outlive it, above all a static one. */
  entry: string
  /** Markup for the host element: stylesheet links and the component's HTML. */
  markup: string
  /** The props that were rendered, after their trip through JSON. */
  props: C['props']
}

const ROOT = 'data-mfecp-root'

export const wrapMarkup = (id: string, html: string, stylesheets: string[]) =>
  `${stylesheets.map((href) => `<link rel="stylesheet" href="${href}">`).join('')}<div ${ROOT}="${id}">${html}</div>`

/** The element to mount into: the server-rendered one if there is any, otherwise a new one. */
export function createTarget(host: HTMLElement, ssr?: ServerRendered): HTMLElement {
  const rendered = ssr && host.querySelector<HTMLElement>(`[${ROOT}="${ssr.id}"]`)
  if (rendered) return rendered
  const target = document.createElement('div')
  host.append(target)
  return target
}
