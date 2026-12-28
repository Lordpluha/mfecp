import { Component, EventEmitter, Input, Output } from '@angular/core'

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
