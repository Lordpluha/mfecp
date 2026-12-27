'use client'

import {
  type Contract,
  createSession,
  type LoadOptions,
  loadRemoteComponent,
  type MfecpError,
  type RemoteReference,
  type Session,
} from '@lordpluha/mfecp-core'
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { type EventHandlers, handlerName, isHandler } from './props.js'

export type { EventHandlers } from './props.js'

export interface RemoteSlots {
  /** Shown on the server and until the remote has rendered. */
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
type AnyProps = Record<string, unknown>

const LOADING: Status = { state: 'loading' }

function shallowEqual(a: AnyProps, b: AnyProps) {
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length && keys.every((key) => Object.hasOwn(b, key) && Object.is(a[key], b[key]))
}

function splitProps(all: AnyProps) {
  const props: AnyProps = {}
  const handlers: AnyProps = {}
  for (const [key, value] of Object.entries(all)) (isHandler(key, value) ? handlers : props)[key] = value
  return { props, handlers }
}

/**
 * Turns a remote component into a React component with typed props and event handlers.
 * Call it at module scope. It works in a Next.js Client Component: the server renders `fallback`.
 */
export function createRemoteComponent<C extends Contract>(reference: RemoteReference, options: LoadOptions = {}) {
  function Remote({ fallback = null, errorFallback = null, ...rest }: RemoteSlots & AnyProps) {
    const { props, handlers } = splitProps(rest)
    const host = useRef<HTMLDivElement>(null)
    const session = useRef<Session<C>>(null)
    const latest = useRef({ props, handlers })
    const [status, setStatus] = useState(LOADING)
    const [attempt, setAttempt] = useState(0)

    // Handlers are read when an event arrives, so an inline handler never causes a remote update.
    useLayoutEffect(() => {
      const changed = !shallowEqual(latest.current.props, props)
      latest.current = { props: changed ? props : latest.current.props, handlers }
      if (changed) session.current?.update(props as C['props'])
    })

    useEffect(() => {
      // A fresh element per mount: Strict Mode remounts before the previous unmount has finished.
      const target = document.createElement('div')
      host.current?.append(target)
      const current = createSession<C>({
        target,
        props: latest.current.props as C['props'],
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
    }, [attempt])

    const retry = () => {
      setStatus(LOADING)
      setAttempt((value) => value + 1)
    }

    return (
      <>
        {status.state === 'loading' && fallback}
        {status.state === 'failed' &&
          (typeof errorFallback === 'function' ? errorFallback(status.error, retry) : errorFallback)}
        <div ref={host} data-mfecp={reference.name} hidden={status.state !== 'ready'} />
      </>
    )
  }
  Remote.displayName = `Remote(${reference.name})`
  return Remote as unknown as (props: RemoteProps<C>) => ReactNode
}
