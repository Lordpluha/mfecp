import { ChangeDetectionStrategy, Component } from '@angular/core'
import { bootstrapApplication } from '@angular/platform-browser'
import { ReviewCard } from './mfecp/review-card'

/** The remote is also an application of its own and uses the component without MFECP. */
@Component({
  selector: 'app-root',
  imports: [ReviewCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>Reviews, running standalone</h1>
      <review-card product="Turntable" />
    </main>
  `,
})
class App {}

bootstrapApplication(App).catch((error: unknown) => console.error(error))
