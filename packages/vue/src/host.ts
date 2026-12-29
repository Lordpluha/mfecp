import {
  type AnyProps,
  type Contract,
  createSession,
  createTarget,
  type EventHandlers,
  handlerName,
  type LoadOptions,
  loadRemoteComponent,
  type MfecpError,
  type RemoteReference,
  type ServerRendered,
  type Session,
  shallowEqual,
  splitProps,
} from '@lordpluha/mfecp-core'
import { camelize, defineComponent, Fragment, h, onBeforeUnmount, onMounted, onUpdated, shallowRef, type VNode } from 'vue'

export { type EventHandlers, type MountReport, observeRemotes, preloadRemoteComponent, type ServerRendered } from '@lordpluha/mfecp-core'

export interface RemoteSlots {
  /** Shown until the remote has rendered, unless `ssr` is given. */
  fallback?: () => VNode[]
  /** Shown when the remote fails to load, mount or render. */
  errorFallback?: (scope: { error: MfecpError; retry: () => void }) => VNode[]
}

/** A Vue component with the props, events and slots of contract `C`. */
export type RemoteVueComponent<C extends Contract> = new () => {
  $props: C['props'] &
    EventHandlers<C> & {
      /** Result of `renderRemoteComponent`. Read once, during setup. */
      ssr?: ServerRendered
    }
  $slots: RemoteSlots
}

type Status = { state: 'loading' | 'ready' } | { state: 'failed'; error: MfecpError }

/** Contract props arrive as attributes, because their names are not known at runtime. */
function readAttrs(attrs: AnyProps) {
  const { class: className, style, ssr: _ssr, ...rest } = attrs
  const all: AnyProps = {}
  for (const [key, value] of Object.entries(rest)) {
    // Two listeners for one event, for example from `v-bind` and a template, arrive as an array.
    const merged = Array.isArray(value) && /^on[A-Z]/.test(key) && value.every((item) => typeof item === 'function')
    all[camelize(key)] = merged ? (payload: unknown) => value.forEach((handler) => handler(payload)) : value
  }
  return { ...splitProps(all), root: { class: className, style } }
}

/**
 * Turns a remote component into a Vue component with typed props and events.
 * Call it at module scope. The server renders `ssr` if given, and the `fallback` slot otherwise.
 */
export function createRemoteComponent<C extends Contract>(
  reference: RemoteReference<C>,
  options: LoadOptions = {},
): RemoteVueComponent<C> {
  return defineComponent({
    name: `Remote${reference.name}`,
    inheritAttrs: false,
    setup(_props, { attrs, slots }) {
      const host = shallowRef<HTMLElement>()
      const rendered = attrs.ssr as ServerRendered<C> | undefined
      const status = shallowRef<Status>({ state: rendered ? 'ready' : 'loading' })
      let latest = readAttrs(attrs)
      let session: Session<C> | undefined
      let target: HTMLElement | undefined

      const start = (ssr?: ServerRendered<C>) => {
        if (!host.value) return
        target = createTarget(host.value, ssr)
        session = createSession<C>({
          target,
          reference,
          props: latest.props as C['props'],
          ssr,
          load: () => loadRemoteComponent<C>(reference, options),
          timeoutMs: options.timeoutMs,
          onReady: () => {
            status.value = { state: 'ready' }
          },
          onError: (error) => {
            status.value = { state: 'failed', error }
          },
          onEvent: (event, payload) => {
            const handler = latest.handlers[handlerName(event)]
            if (typeof handler === 'function') handler(payload)
          },
        })
      }
      const stop = () => {
        session?.dispose()
        target?.remove()
      }
      const retry = () => {
        stop()
        status.value = { state: 'loading' }
        start()
      }

      onMounted(() => start(rendered))
      onBeforeUnmount(stop)
      onUpdated(() => {
        const next = readAttrs(attrs)
        const changed = !shallowEqual(latest.props, next.props)
        latest = next
        if (changed) session?.update(next.props as C['props'])
      })

      return () => {
        const current = status.value
        return h(Fragment, [
          current.state === 'loading' ? slots.fallback?.() : undefined,
          current.state === 'failed' ? slots.errorFallback?.({ error: current.error, retry }) : undefined,
          h('div', {
            ...readAttrs(attrs).root,
            ref: host,
            'data-mfecp': reference.name,
            hidden: current.state !== 'ready',
            ...(rendered && { innerHTML: rendered.markup }),
          }),
        ])
      }
    },
  }) as unknown as RemoteVueComponent<C>
}
