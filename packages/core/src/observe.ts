import type { MfecpError } from './errors.js'
import type { RemoteReference } from './loader.js'

/** What became of one mount of a remote component. */
export interface MountReport {
  reference: RemoteReference
  /** Time from the start of the mount to this report. It includes loading. */
  durationMs: number
  /** Whether the component was on the page. With an `error`, it failed afterwards. */
  mounted: boolean
  error?: MfecpError
}

const listeners = new Set<(report: MountReport) => void>()

/**
 * Calls `listener` whenever a remote component of this page is mounted or fails, for logs and metrics.
 * Mounts that the host gives up before that are not reported. Returns a function that stops it.
 */
export function observeRemotes(listener: (report: MountReport) => void): () => void {
  // An own function per call, so that observing twice with one listener can be undone once.
  const own = (report: MountReport) => listener(report)
  listeners.add(own)
  return () => void listeners.delete(own)
}

export function notify(report: MountReport): void {
  for (const listener of listeners)
    try {
      listener(report)
    } catch (error) {
      // Monitoring must not break what it watches.
      console.error(error)
    }
}
