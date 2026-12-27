import { ChangeDetectionStrategy, Component } from '@angular/core'

/** Loaded on demand, to cover lazy chunks across origins. */
@Component({
  selector: 'review-details',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<p class="details" data-testid="details">Average 4.6 of 5</p>`,
  styles: `
    .details {
      margin: 0;
      color: rgb(22 101 52);
    }
  `,
})
export class Details {}
