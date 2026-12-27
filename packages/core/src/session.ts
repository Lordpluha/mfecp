import type { Contract, Instance, RemoteComponent } from './contract.js'
import { MfecpError, toMfecpError } from './errors.js'
import { DEFAULT_TIMEOUT_MS } from './loader.js'

export interface SessionOptions<C extends Contract> {
  target: HTMLElement
  props: C['props']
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
  const { target, load, onEvent, onReady, onError, timeoutMs = DEFAULT_TIMEOUT_MS } = options
  const controller = new AbortController()
  let props = options.props
  let instance: Instance<C> | undefined
  let disposed = false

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
    if (disposed) return
    disposed = true
    clearTimeout(timer)
    controller.abort()
    if (instance) release(instance)
    instance = undefined
  }

  const fail = (error: unknown) => {
    if (disposed) return
    dispose()
    onError(toMfecpError(error))
  }

  const timer = setTimeout(
    () => fail(new MfecpError('TIMEOUT', `the component did not mount within ${timeoutMs} ms`)),
    timeoutMs,
  )

  const start = async () => {
    const component = await load()
    if (disposed) return
    const initial = props
    const mounted = await component.mount(target, {
      props: initial,
      emit: (event, payload) => {
        if (!disposed) onEvent(event, payload)
      },
      onError: fail,
      signal: controller.signal,
    })
    if (disposed) return release(mounted)
    clearTimeout(timer)
    instance = mounted
    if (props !== initial) mounted.update(props)
    if (!disposed) onReady?.()
  }
  start().catch(fail)

  return {
    update(next) {
      if (disposed) return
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
