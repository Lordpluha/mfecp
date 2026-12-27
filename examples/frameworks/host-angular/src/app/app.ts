import { MfecpRemote } from '@lordpluha/mfecp-angular/host'
import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core'
import { reviewCard } from './remotes'

@Component({
  selector: 'app-root',
  imports: [MfecpRemote],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>Shop, running on Angular</h1>
      <button type="button" (click)="product.set('Amplifier')">Next product</button>
      <button type="button" (click)="note.set(!note())">Toggle note</button>
      <button type="button" (click)="visible.set(!visible())">Toggle card</button>
      <button type="button" (click)="product.set('crash')">Break the remote</button>
      @if (visible()) {
        <mfecp-remote [remote]="reviewCard" [props]="props()" [on]="{ onRate: rate }">
          <ng-template #fallback><p>Loading reviews…</p></ng-template>
          <ng-template #errorFallback let-error let-retry="retry">
            <p role="alert">
              {{ error.code }}
              <button type="button" (click)="product.set('Speaker'); retry()">Retry</button>
            </p>
          </ng-template>
        </mfecp-remote>
      }
      <p data-testid="last">Last rating: {{ last() ?? 'none' }}</p>
    </main>
  `,
})
export class App {
  protected readonly reviewCard = reviewCard
  protected readonly product = signal('Turntable')
  protected readonly note = signal(true)
  protected readonly visible = signal(true)
  protected readonly last = signal<number | undefined>(undefined)
  protected readonly props = computed(() => ({ product: this.product(), ...(this.note() && { note: 'Sale' }) }))
  protected readonly rate = ({ stars }: { stars: number }) => this.last.set(stars)
}
