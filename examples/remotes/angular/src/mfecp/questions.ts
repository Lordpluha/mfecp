import type { QuestionsContract } from '@poc/contract'
import { HttpClient } from '@angular/common/http'
import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core'
import { publicUrl } from 'virtual:mfecp-assets'

/** Loads its data on the server, and starts in the browser with the same data. */
@Component({
  selector: 'review-questions',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section>
      <h2>{{ heading() }}</h2>
      <ul>
        @for (question of questions(); track question) {
          <li>{{ question }}</li>
        } @empty {
          <li>Loading questions…</li>
        }
      </ul>
      <label>Your question <input #field name="question" /></label>
      <button type="button" (click)="ask.emit({ text: field.value })">Ask</button>
      <button type="button" (click)="reload()">Reload</button>
    </section>
  `,
})
export class Questions {
  readonly heading = input.required<string>()
  readonly ask = output<QuestionsContract['events']['ask']>()

  private readonly http = inject(HttpClient)
  protected readonly questions = signal<string[]>([])

  constructor() {
    this.reload()
  }

  protected reload() {
    this.http.get<string[]>(publicUrl('data/questions.json')).subscribe((questions) => this.questions.set(questions))
  }
}
