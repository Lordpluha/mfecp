import { afterEach, describe, expect, it, vi } from 'vitest'
import { createSession, type MountContext, observeRemotes, PROTOCOL_VERSION, type RemoteComponent } from '../src/index.js'

interface C {
  props: { n: number }
  events: { ping: number }
}

const reference = { manifest: 'https://remote.test/manifest.json', name: 'X' }

function setup(over: { mountGate?: Promise<void>; loadGate?: Promise<void>; timeoutMs?: number; named?: boolean } = {}) {
  const update = vi.fn()
  const unmount = vi.fn()
  const onEvent = vi.fn()
  const onError = vi.fn()
  const onReady = vi.fn()
  const contexts: MountContext<C>[] = []
  const component: RemoteComponent<C> = {
    protocol: PROTOCOL_VERSION,
    meta: { name: 'X', events: ['ping'] },
    async mount(_target, context) {
      contexts.push(context)
      await over.mountGate
      return { update, unmount }
    },
  }
  const session = createSession<C>({
    target: {} as HTMLElement,
    ...(over.named !== false && { reference }),
    props: { n: 1 },
    load: async () => {
      await over.loadGate
      return component
    },
    onEvent,
    onError,
    onReady,
    timeoutMs: over.timeoutMs,
  })
  return { session, update, unmount, onEvent, onError, onReady, contexts }
}
const gate = () => Promise.withResolvers<void>()
const flush = () => new Promise((resolve) => setTimeout(resolve))

afterEach(() => vi.useRealTimers())

describe('createSession', () => {
  it('mounts, updates and delivers events', async () => {
    const s = setup()
    await flush()
    expect(s.onReady).toHaveBeenCalledOnce()
    s.session.update({ n: 2 })
    expect(s.update).toHaveBeenCalledExactlyOnceWith({ n: 2 })
    s.contexts[0]!.emit('ping', 7)
    expect(s.onEvent).toHaveBeenCalledWith('ping', 7)
  })

  it('applies only the newest update made while mounting', async () => {
    const mount = gate()
    const s = setup({ mountGate: mount.promise })
    await flush()
    s.session.update({ n: 2 })
    s.session.update({ n: 3 })
    expect(s.update).not.toHaveBeenCalled()
    mount.resolve()
    await flush()
    expect(s.update).toHaveBeenCalledExactlyOnceWith({ n: 3 })
  })

  it('mounts with the newest props when updated while loading', async () => {
    const load = gate()
    const s = setup({ loadGate: load.promise })
    s.session.update({ n: 5 })
    load.resolve()
    await flush()
    expect(s.contexts[0]!.props).toEqual({ n: 5 })
    expect(s.update).not.toHaveBeenCalled()
  })

  it('never mounts when disposed while loading', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const load = gate()
    const s = setup({ loadGate: load.promise })
    s.session.dispose()
    load.resolve()
    await flush()
    expect(s.contexts).toHaveLength(0)
    expect(log).not.toHaveBeenCalled()
    log.mockRestore()
  })

  it('unmounts a mount that settles after disposal, and aborts its signal', async () => {
    const mount = gate()
    const s = setup({ mountGate: mount.promise })
    await flush()
    s.session.dispose()
    expect(s.contexts[0]!.signal.aborted).toBe(true)
    mount.resolve()
    await flush()
    expect(s.unmount).toHaveBeenCalledOnce()
    expect(s.onReady).not.toHaveBeenCalled()
  })

  it('unmounts once and goes silent after disposal', async () => {
    const s = setup()
    await flush()
    s.session.dispose()
    s.session.dispose()
    s.session.update({ n: 9 })
    s.contexts[0]!.emit('ping', 1)
    s.contexts[0]!.onError(new Error('late'))
    expect(s.unmount).toHaveBeenCalledOnce()
    expect(s.update).not.toHaveBeenCalled()
    expect(s.onEvent).not.toHaveBeenCalled()
    expect(s.onError).not.toHaveBeenCalled()
  })

  it('unmounts once when unmounting disposes of the session again', async () => {
    const s = setup()
    await flush()
    s.unmount.mockImplementation(() => s.session.dispose())
    s.session.dispose()
    expect(s.unmount).toHaveBeenCalledOnce()
  })

  it('reports one error and releases the mount', async () => {
    const s = setup()
    await flush()
    s.contexts[0]!.onError(new Error('boom'))
    s.contexts[0]!.onError(new Error('again'))
    expect(s.onError).toHaveBeenCalledOnce()
    expect(s.onError.mock.calls[0]![0]).toMatchObject({ code: 'REMOTE_FAILED' })
    expect(s.unmount).toHaveBeenCalledOnce()
  })

  it('times out a mount that never settles', async () => {
    vi.useFakeTimers()
    const s = setup({ mountGate: new Promise(() => {}), timeoutMs: 50 })
    await vi.advanceTimersByTimeAsync(60)
    expect(s.onError.mock.calls[0]![0]).toMatchObject({
      code: 'TIMEOUT',
      message: expect.stringContaining('did not mount within 50 ms'),
    })
  })

  it('leaves no timer behind once mounted or disposed', async () => {
    vi.useFakeTimers()
    setup({ timeoutMs: 50 })
    const pending = setup({ loadGate: new Promise(() => {}), timeoutMs: 50 })
    await vi.advanceTimersByTimeAsync(1)
    pending.session.dispose()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('fails the mount when an update throws', async () => {
    const s = setup()
    await flush()
    s.update.mockImplementation(() => {
      throw new Error('bad update')
    })
    s.session.update({ n: 2 })
    expect(s.onError.mock.calls[0]![0]).toMatchObject({ code: 'REMOTE_FAILED', message: '[REMOTE_FAILED] bad update' })
    expect(s.unmount).toHaveBeenCalledOnce()
  })

  it('is not ready when the held update breaks the component', async () => {
    const mount = gate()
    const s = setup({ mountGate: mount.promise })
    await flush()
    s.update.mockImplementation(() => s.contexts[0]!.onError(new Error('late')))
    s.session.update({ n: 2 })
    mount.resolve()
    await flush()
    expect(s.onError).toHaveBeenCalledOnce()
    expect(s.onReady).not.toHaveBeenCalled()
  })

  it.each([
    ['throws', () => { throw new Error('stuck') }],
    ['rejects', () => Promise.reject(new Error('stuck'))],
  ])('only logs an unmount that %s', async (_name, unmount) => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const s = setup()
    await flush()
    s.unmount.mockImplementation(unmount)
    s.session.dispose()
    await flush()
    expect(log).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ message: '[REMOTE_FAILED] stuck' }))
    expect(s.onError).not.toHaveBeenCalled()
    log.mockRestore()
  })

  it('works without onReady', async () => {
    const onError = vi.fn()
    createSession<C>({
      target: {} as HTMLElement,
      props: { n: 1 },
      load: async () => ({
        protocol: PROTOCOL_VERSION,
        meta: { name: 'X', events: ['ping'] },
        mount: () => ({ update() {}, unmount() {} }),
      }),
      onEvent: () => {},
      onError,
    })
    await flush()
    expect(onError).not.toHaveBeenCalled()
  })
})

describe('observeRemotes', () => {
  const stops: Array<() => void> = []
  const observe = (listener = vi.fn()) => {
    const stop = observeRemotes(listener)
    stops.push(stop)
    return { listener, stop }
  }
  afterEach(() => {
    for (const stop of stops.splice(0)) stop()
    vi.restoreAllMocks()
  })

  it('measures from the start of the mount to its end', async () => {
    vi.useFakeTimers()
    const { listener } = observe()
    const loadGate = gate()
    const s = setup({ loadGate: loadGate.promise })
    await vi.advanceTimersByTimeAsync(250)
    expect(listener).not.toHaveBeenCalled()
    loadGate.resolve()
    await vi.advanceTimersByTimeAsync(0)
    expect(listener).toHaveBeenCalledExactlyOnceWith({ reference, durationMs: 250, mounted: true })
    expect(listener.mock.calls[0]![0]).not.toHaveProperty('error')
    s.session.dispose()
    expect(listener).toHaveBeenCalledOnce()
  })

  it('tells a failure before the mount from one after it', async () => {
    vi.useFakeTimers()
    const { listener } = observe()
    const before = setup({ loadGate: new Promise(() => {}), timeoutMs: 100 })
    await vi.advanceTimersByTimeAsync(100)
    expect(listener).toHaveBeenLastCalledWith({ reference, durationMs: 100, mounted: false, error: before.onError.mock.calls[0]![0] })
    const after = setup()
    await vi.advanceTimersByTimeAsync(40)
    after.contexts[0]!.onError(new Error('late'))
    expect(listener).toHaveBeenLastCalledWith({ reference, durationMs: 40, mounted: true, error: after.onError.mock.calls[0]![0] })
    expect(listener).toHaveBeenCalledTimes(3)
  })

  it('reports neither abandoned mounts nor sessions without a reference', async () => {
    const { listener } = observe()
    setup().session.dispose()
    const unnamed = setup({ named: false })
    await flush()
    expect(unnamed.onReady).toHaveBeenCalledOnce()
    expect(listener).not.toHaveBeenCalled()
  })

  it('stops each observer on its own', async () => {
    const { listener, stop } = observe()
    observe(listener)
    stop()
    stop()
    setup()
    await flush()
    expect(listener).toHaveBeenCalledOnce()
  })

  it('survives an observer that throws', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const broken = new Error('no network')
    observe(vi.fn(() => { throw broken }))
    const { listener } = observe()
    const s = setup()
    await flush()
    expect(s.onReady).toHaveBeenCalledOnce()
    expect(s.onError).not.toHaveBeenCalled()
    expect(listener).toHaveBeenCalledOnce()
    expect(log).toHaveBeenCalledExactlyOnceWith(broken)
  })
})
