import { createRemoteComponent, MfecpRemote, type ServerRendered } from '@lordpluha/mfecp-angular/host'
import { renderRemoteComponent } from '@lordpluha/mfecp-angular/server'
import { initialProps, type ReviewCardContract, reviewCard } from '@poc/contract'
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  makeStateKey,
  PendingTasks,
  PLATFORM_ID,
  signal,
  TransferState,
} from '@angular/core'
import { isPlatformServer } from '@angular/common'
import { ActivatedRoute } from '@angular/router'

@Component({
  selector: 'app-shop',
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
export class Shop {
  private readonly state = inject(TransferState)
  private readonly route = inject(ActivatedRoute).snapshot
  private readonly name = this.route.paramMap.get('remote') ?? this.route.queryParamMap.get('remote') ?? 'react'
  private readonly key = makeStateKey<ServerRendered | undefined>(`review-card-${this.name}`)
  private readonly reference = reviewCard(this.name)
  protected readonly remote = createRemoteComponent<ReviewCardContract>(this.reference)
  protected readonly ssr = signal(this.state.get(this.key, undefined))
  protected readonly product = signal(initialProps.product)
  protected readonly last = signal<number | undefined>(undefined)
  protected readonly props = computed(() => ({ ...initialProps, product: this.product() }))
  protected readonly rate = ({ stars }: { stars: number }) => this.last.set(stars)

  constructor() {
    // The server waits for pending tasks before it sends the page.
    if (isPlatformServer(inject(PLATFORM_ID)))
      inject(PendingTasks).run(async () => {
        this.ssr.set(await renderRemoteComponent(this.reference, initialProps))
        this.state.set(this.key, this.ssr())
      })
  }
}
