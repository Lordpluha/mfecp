import { Component, EventEmitter, Input, Output, VERSION } from '@angular/core'

// Decorators as calls: they need neither the Angular compiler nor a transform.
export class Card {
  text = ''
  rate = new EventEmitter<number>()
  get shown() {
    if (this.text === 'bad render') throw new Error('bad render')
    return this.text
  }
  click() {
    if (this.text === 'bad click') throw new Error('bad click')
    this.rate.emit(5)
  }
}
Input()(Card.prototype, 'text')
Output()(Card.prototype, 'rate')
Component({
  selector: 'test-card',
  template: '<button (click)="click()">{{ shown }}</button>',
  styles: 'button { color: red }',
})(Card)

/** What the server build renders for `{ text: 'a' }`. The browser build has to take it over. */
export const SERVER_HTML =
  '<style ng-app-id="mfecp-Card">button[_ngcontent-mfecp-Card-c2225533501] { color: red }</style>' +
  `<test-card ng-version="${VERSION.full}" _nghost-mfecp-card-c2225533501="" ngh="0" data-mfecp-state="{&quot;__nghData__&quot;:[{}]}">` +
  '<button _ngcontent-mfecp-card-c2225533501="">a</button></test-card>'
