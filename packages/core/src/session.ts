import { shallowEqual } from './adapter.js'
import type { Contract, Instance, RemoteComponent } from './contract.js'
import { MfecpError, toMfecpError } from './errors.js'
import { DEFAULT_TIMEOUT_MS, entryOf, type RemoteReference } from './loader.js'
import { notify } from './observe.js'
import type { ServerRendered } from './ssr.js'

export interface SessionOptions<C extends Contract> {
  target: HTMLElement
  /** Names the component for `observeRemotes`. Without it the mount is not reported. */
  reference?: RemoteReference<C>
  props: C['props']
  /** Given when `target` holds server-rendered HTML. */
  ssr?: ServerRendered<C>
  load: () => Promise<RemoteComponent<C>>
  onEvent: (event: string, payload: unknown) => void
  onReady?: () => void
  /** Called at most once. The session is already disposed of when it runs. */
  onError: (error: MfecpError) => void
  /** Budget for loading and mounting together. */
  timeoutMs?: number
}

export interface Session<C extends Contract> {
  update(props: C['props']): void
  dispose(): void
}

/**
 * Drives one mount and owns the ordering rules, so that framework adapters do not have to:
 * - updates made before the mount settles are held, and only the newest is applied;
 * - disposing during a pending mount unmounts it as soon as it settles;
 * - `unmount` runs at most once, and nothing is delivered to the host after disposal.
 */
export function createSession<C extends Contract>(options: SessionOptions<C>): Session<C> {
  const { target, reference, ssr, load, onEvent, onReady, onError, timeoutMs = DEFAULT_TIMEOUT_MS } = options
  const controller = new AbortController()
  let props = options.props
  let instance: Instance<C> | undefined
  let disposed = false
  let ready = false
  const started = performance.now()

  const tell = (error?: MfecpError) => {
    if (reference) notify({ reference, durationMs: performance.now() - started, mounted: ready, ...(error && { error }) })
  }

  const release = (mounted: Instance<C>) => {
    // Cleanup failures cannot be recovered from, and must not break the host's own teardown.
    const report = (error: unknown) => console.error(toMfecpError(error))
    try {
      Promise.resolve(mounted.unmount()).catch(report)
    } catch (error) {
      report(error)
    }
  }

  const dispose = () => {
    disposed = true
    clearTimeout(timer)
    controller.abort()
    // Forgotten first: `unmount` may lead the host to dispose of the session again.
    const mounted = instance
    instance = undefined
    if (mounted) release(mounted)
  }

  const fail = (error: unknown) => {
    if (disposed) return
    dispose()
    const reason = toMfecpError(error)
    tell(reason)
    onError(reason)
  }

  const timer = setTimeout(
    () => fail(new MfecpError('TIMEOUT', `the component did not mount within ${timeoutMs} ms`)),
    timeoutMs,
  )

  const start = async () => {
    const component = await load()
    if (disposed) return
    // Hydration has to start from the props the server used.
    const initial = ssr ? ssr.props : props
    // Another version of the component may render something else, so its HTML cannot be taken over.
    const hydrates = ssr && component.meta.hydrates && entryOf(component) === ssr.entry
    // Without hydration, the server's HTML stays visible until its replacement is complete.
    const replacement = ssr && !hydrates ? document.createElement('div') : undefined
    if (replacement) {
      replacement.hidden = true
      target.append(replacement)
    }
    const mounted = await component.mount(replacement ?? target, {
      props: initial,
      ...(hydrates && { hydrateId: ssr.id }),
      emit: (event, payload) => {
        if (!disposed) onEvent(event, payload)
      },
      onError: fail,
      signal: controller.signal,
    })
    if (disposed) return release(mounted)
    clearTimeout(timer)
    instance = mounted
    if (replacement) {
      target.replaceChildren(replacement)
      replacement.hidden = false
    }
    if (!shallowEqual(props as Record<string, unknown>, initial as Record<string, unknown>)) mounted.update(props)
    if (disposed) return
    ready = true
    tell()
    onReady?.()
  }
  start().catch(fail)

  return {
    update(next) {
      props = next
      try {
        instance?.update(next)
      } catch (error) {
        fail(error)
      }
    },
    dispose,
  }
}
