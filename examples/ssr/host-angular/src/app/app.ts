import { createRemoteComponent, MfecpRemote, type ServerRendered } from '@lordpluha/mfecp-angular/host'
import { renderRemoteComponent } from '@lordpluha/mfecp-angular/server'
import type { ReviewCardContract } from '@poc/contract'
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  makeStateKey,
  PendingTasks,
  REQUEST,
  signal,
  TransferState,
} from '@angular/core'
import { initialProps, reviewCard } from './remotes'

const SSR = makeStateKey<ServerRendered | undefined>('review-card')

@Component({
  selector: 'app-root',
  imports: [MfecpRemote],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>Shop, server-rendered by Angular</h1>
      <button type="button" (click)="product.set('Amplifier')">Next product</button>
      <mfecp-remote [remote]="remote" [props]="props()" [on]="{ onRate: rate }" [ssr]="ssr()">
        <ng-template #fallback><p>Loading reviews…</p></ng-template>
        <ng-template #errorFallback let-error
          ><p role="alert">{{ error.code }}</p></ng-template
        >
      </mfecp-remote>
      <p data-testid="last">Last rating: {{ last() ?? 'none' }}</p>
    </main>
  `,
})
export class App {
  private readonly request = inject(REQUEST)
  private readonly state = inject(TransferState)
  private readonly reference = reviewCard(
    new URL(this.request?.url ?? location.href).searchParams.get('remote') ?? 'react',
  )
  protected readonly remote = createRemoteComponent<ReviewCardContract>(this.reference)
  protected readonly ssr = signal(this.state.get(SSR, undefined))
  protected readonly product = signal(initialProps.product)
  protected readonly last = signal<number | undefined>(undefined)
  protected readonly props = computed(() => ({ ...initialProps, product: this.product() }))
  protected readonly rate = ({ stars }: { stars: number }) => this.last.set(stars)

  constructor() {
    // Only the server has a request. It waits for pending tasks before it sends the page.
    if (this.request)
      inject(PendingTasks).run(async () => {
        this.ssr.set(await renderRemoteComponent(this.reference, initialProps))
        this.state.set(SSR, this.ssr())
      })
  }
}
