/** Protocol version implemented by this package. While it is 0.x, a minor bump is breaking. */
export const PROTOCOL_VERSION = '0.1'

/** The typed surface of a component: input props and output events (name -> payload). */
export interface Contract {
  props: object
  events: object
}

export type Emit<C extends Contract> = <K extends keyof C['events'] & string>(
  event: K,
  payload: C['events'][K],
) => void

export interface MountContext<C extends Contract> {
  /** Initial props. Always a full snapshot. */
  props: C['props']
  emit: Emit<C>
  /** Reports a failure that happens after `mount` returned, such as a render error. */
  onError(error: unknown): void
  /** Aborted when the host disposes of the mount, even if `mount` has not settled yet. */
  signal: AbortSignal
}

export interface Instance<C extends Contract> {
  /** Replaces all props. A key missing from `props` is unset, not kept. */
  update(props: C['props']): void
  /** Releases everything the mount created. */
  unmount(): void | Promise<void>
}

export interface ComponentMeta<C extends Contract = Contract> {
  name: string
  /** Every event the component can emit. Types are erased, so adapters need the names at runtime. */
  events: ReadonlyArray<keyof C['events'] & string>
}

/** What a remote entry module exports as `default`. */
export interface RemoteComponent<C extends Contract = Contract> {
  protocol: string
  meta: ComponentMeta<C>
  mount(target: HTMLElement, context: MountContext<C>): Instance<C> | Promise<Instance<C>>
}

export interface ManifestComponent {
  /** ES module URL, relative to the manifest. */
  entry: string
  /** Stylesheet URLs, relative to the manifest. */
  css: string[]
}

export interface Manifest {
  protocol: string
  name: string
  version: string
  components: Record<string, ManifestComponent>
}
