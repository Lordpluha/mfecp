'use client'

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
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react'

export { type EventHandlers, type MountReport, observeRemotes, preloadRemoteComponent, type ServerRendered } from '@lordpluha/mfecp-core'

export interface RemoteSlots {
  /** Result of `renderRemoteComponent`. Read once, on the first render. */
  ssr?: ServerRendered
  /** Shown until the remote has rendered, unless `ssr` is given. */
  fallback?: ReactNode
  /** Shown when the remote fails to load, mount or render. */
  errorFallback?: ReactNode | ((error: MfecpError, retry: () => void) => ReactNode)
}

export type RemoteProps<C extends Contract> = C['props'] &
  EventHandlers<C> &
  RemoteSlots & {
    /** React elements cannot cross the boundary. */
    children?: never
  }

type Status = { state: 'loading' | 'ready' } | { state: 'failed'; error: MfecpError }

const LOADING: Status = { state: 'loading' }

/**
 * Turns a remote component into a React component with typed props and event handlers.
 * Call it at module scope. In Next.js that is a Client Component.
 * The server renders `ssr` if given, and `fallback` otherwise.
 */
export function createRemoteComponent<C extends Contract>(reference: RemoteReference<C>, options: LoadOptions = {}) {
  function Remote({ ssr, fallback = null, errorFallback = null, ...rest }: RemoteSlots & AnyProps) {
    const { props, handlers } = splitProps(rest)
    const host = useRef<HTMLDivElement>(null)
    const session = useRef<Session<C>>(null)
    const latest = useRef({ props, handlers })
    const taken = useRef(false)
    const [rendered] = useState(ssr)
    const [status, setStatus] = useState<Status>(rendered ? { state: 'ready' } : LOADING)
    const [attempt, setAttempt] = useState(0)

    // Handlers are read when an event arrives, so an inline handler never causes a remote update.
    useLayoutEffect(() => {
      const changed = !shallowEqual(latest.current.props, props)
      latest.current = { props: changed ? props : latest.current.props, handlers }
      if (changed) session.current?.update(props as C['props'])
    })

    useEffect(() => {
      // A fresh element per mount: Strict Mode remounts before the previous unmount has finished.
      if (!host.current) return
      const first = taken.current ? undefined : rendered
      taken.current = true
      const target = createTarget(host.current, first)
      const current = createSession<C>({
        target,
        reference,
        props: latest.current.props as C['props'],
        ssr: first as ServerRendered<C> | undefined,
        load: () => loadRemoteComponent<C>(reference, options),
        timeoutMs: options.timeoutMs,
        onReady: () => setStatus({ state: 'ready' }),
        onError: (error) => setStatus({ state: 'failed', error }),
        onEvent: (event, payload) => {
          const handler = latest.current.handlers[handlerName(event)]
          if (typeof handler === 'function') handler(payload)
        },
      })
      session.current = current
      return () => {
        session.current = null
        current.dispose()
        target.remove()
      }
    }, [attempt, rendered])

    const retry = () => {
      setStatus(LOADING)
      setAttempt((value) => value + 1)
    }

    return (
      <>
        {status.state === 'loading' && fallback}
        {status.state === 'failed' &&
          (typeof errorFallback === 'function' ? errorFallback(status.error, retry) : errorFallback)}
        <div
          ref={host}
          data-mfecp={reference.name}
          hidden={status.state !== 'ready'}
          {...(rendered && { dangerouslySetInnerHTML: { __html: rendered.markup }, suppressHydrationWarning: true })}
        />
      </>
    )
  }
  Remote.displayName = `Remote(${reference.name})`
  return Remote as unknown as (props: RemoteProps<C>) => ReactNode
}
