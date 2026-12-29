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
} from '@lordpluha/mfecp-core'
import { NgTemplateOutlet } from '@angular/common'
import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  contentChild,
  type ElementRef,
  inject,
  input,
  signal,
  type TemplateRef,
  untracked,
  viewChild,
} from '@angular/core'
import { DomSanitizer } from '@angular/platform-browser'

export { type EventHandlers, type MountReport, observeRemotes, preloadRemoteComponent, type ServerRendered } from '@lordpluha/mfecp-core'

declare const contract: unique symbol

/** A remote component together with the type of its contract. */
export interface AngularRemote<C extends Contract> {
  reference: RemoteReference<C>
  options: LoadOptions
  /** Type only. */
  [contract]?: C
}

/** Describes a remote component for `<mfecp-remote>`. */
export function createRemoteComponent<C extends Contract>(
  reference: RemoteReference<C>,
  options: LoadOptions = {},
): AngularRemote<C> {
  return { reference, options }
}

type Status = { state: 'loading' | 'ready' } | { state: 'failed'; error: MfecpError }

/**
 * Renders a remote component. `props` and `on` are checked against its contract.
 *
 * Angular compiles templates ahead of time, so a component cannot be created by a function call as in
 * the other adapters; this one takes the remote as an input instead.
 *
 * Optional content: `<ng-template #fallback>` and
 * `<ng-template #errorFallback let-error let-retry="retry">`.
 */
@Component({
  selector: 'mfecp-remote',
  imports: [NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: ':host { display: block }',
  template: `
    @let current = status();
    @if (current.state === 'loading' && !markup()) {
      <ng-container [ngTemplateOutlet]="fallback() ?? null" />
    } @else if (current.state === 'failed') {
      <ng-container
        [ngTemplateOutlet]="errorFallback() ?? null"
        [ngTemplateOutletContext]="{ $implicit: current.error, retry }"
      />
    }
    <div
      #host
      [attr.data-mfecp]="remote().reference.name"
      [hidden]="current.state !== 'ready' && !(current.state === 'loading' && markup())"
      [innerHTML]="markup()"
    ></div>
  `,
})
export class MfecpRemote<C extends Contract> {
  readonly remote = input.required<AngularRemote<C>>()
  readonly props = input.required<C['props']>()
  /** Event handlers: `{ onRate: ... }` for the event `rate`. */
  readonly on = input<EventHandlers<C>>({})

  /** Result of `renderRemoteComponent`. Used for the first mount only. */
  readonly ssr = input<ServerRendered | undefined>()

  private readonly sanitizer = inject(DomSanitizer)
  // This HTML comes from the remote, whose code gets to run on the page anyway.
  protected readonly markup = computed(() => {
    const ssr = this.ssr()
    return ssr && this.attempt() === 0 ? this.sanitizer.bypassSecurityTrustHtml(ssr.markup) : null
  })
  protected readonly fallback = contentChild<TemplateRef<unknown>>('fallback')
  protected readonly errorFallback = contentChild<TemplateRef<unknown>>('errorFallback')
  protected readonly status = signal<Status>({ state: 'loading' })
  private readonly host = viewChild.required<ElementRef<HTMLElement>>('host')
  private readonly attempt = signal(0)
  private session: Session<C> | undefined
  private sent: AnyProps = {}

  protected readonly retry = () => {
    this.status.set({ state: 'loading' })
    this.attempt.update((value) => value + 1)
  }

  constructor() {
    // Render effects run only in the browser, so the server renders `ssr` or the fallback.
    afterRenderEffect(() => {
      const props = this.props() as AnyProps
      // An object literal in a template is a new object whenever one of its values changes.
      const changed = !shallowEqual(this.sent, props)
      this.sent = props
      if (changed) untracked(() => this.session?.update(props as C['props']))
    })

    afterRenderEffect((onCleanup) => {
      const ssr = this.attempt() === 0 ? (untracked(this.ssr) as ServerRendered<C> | undefined) : undefined
      const { reference, options } = this.remote()
      const target = createTarget(this.host().nativeElement, ssr)
      const session = createSession<C>({
        target,
        reference,
        props: this.sent as C['props'],
        ssr,
        load: () => loadRemoteComponent<C>(reference, options),
        timeoutMs: options.timeoutMs,
        onReady: () => this.status.set({ state: 'ready' }),
        onError: (error) => this.status.set({ state: 'failed', error }),
        onEvent: (event, payload) => {
          const handler = (this.on() as AnyProps)[handlerName(event)]
          if (typeof handler === 'function') handler(payload)
        },
      })
      this.session = session
      onCleanup(() => {
        this.session = undefined
        session.dispose()
        target.remove()
      })
    })
  }
}
