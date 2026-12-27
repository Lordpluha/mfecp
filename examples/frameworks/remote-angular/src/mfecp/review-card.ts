import type { ReviewCardContract } from '@poc/contract'
import { ChangeDetectionStrategy, Component, computed, input, output, signal, VERSION } from '@angular/core'
import { publicUrl } from 'virtual:mfecp-assets'
import { Details } from './details'
import paper from './paper.svg?no-inline'
import star from './star.svg?no-inline'

@Component({
  selector: 'review-card',
  imports: [Details],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="card" data-testid="card" [style.background-image]="paper">
      <strong data-testid="product">{{ title() }}</strong>
      <em data-testid="note">{{ note() ?? 'No note' }}</em>
      <div>
        @for (value of [1, 2, 3, 4, 5]; track value) {
          <button
            type="button"
            class="star"
            [attr.aria-label]="value + ' stars'"
            [attr.aria-pressed]="value <= stars()"
            (click)="choose(value)"
          >
            <img [src]="star" alt="" width="20" height="20" />
          </button>
        }
      </div>
      <span class="stamp" data-testid="stamp" [style.background-image]="stamp"></span>
      <img [src]="flag" alt="EU" width="30" height="20" />
      <button type="button" (click)="open.set(true)">Show details</button>
      @defer (when open()) {
        <review-details />
      }
      <small data-testid="remote">Remote Angular {{ version }}</small>
    </article>
  `,
  // Angular compiles component styles itself and leaves `url()` alone, so images are bound above.
  styles: `
    .card {
      display: grid;
      gap: 0.5rem;
      max-width: 20rem;
      margin-block: 1rem;
      padding: 1rem;
      border: 2px solid rgb(203 213 225);
      border-radius: 0.75rem;
      font-family: system-ui, sans-serif;
    }

    .star {
      border: 0;
      background: none;
      opacity: 0.3;
    }

    .star[aria-pressed='true'] {
      opacity: 1;
    }

    .stamp {
      width: 32px;
      height: 32px;
    }
  `,
})
export class ReviewCard {
  readonly product = input.required<string>()
  readonly note = input<string>()
  readonly rate = output<ReviewCardContract['events']['rate']>()

  protected readonly star = star
  protected readonly paper = `url("${paper}")`
  protected readonly stamp = `url("${publicUrl('stamp.svg')}")`
  protected readonly flag = publicUrl('flags/eu.svg')
  protected readonly version = VERSION.full
  protected readonly stars = signal(0)
  protected readonly open = signal(false)
  protected readonly title = computed(() => {
    // Lets the example show failure containment.
    if (this.product() === 'crash') throw new Error('Cannot render this product')
    return `Rate ${this.product()}`
  })

  protected choose(value: number) {
    this.stars.set(value)
    this.rate.emit({ stars: value })
  }
}
