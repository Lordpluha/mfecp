// @vitest-environment happy-dom
import '@angular/compiler'
import { type HostInput, testHost } from '@poc/testing'
import { Component, createComponent, provideZonelessChangeDetection, signal } from '@angular/core'
import { createApplication } from '@angular/platform-browser'
import { createRemoteComponent, MfecpRemote, observeRemotes, preloadRemoteComponent } from '../dist/host.js'

testHost({
  async render(container, reference, options, input) {
    const current = signal(input)
    const split = (all: HostInput['all'], handlers: boolean) =>
      Object.fromEntries(Object.entries(all).filter(([, value]) => (typeof value === 'function') === handlers))
    class Host {
      remote = createRemoteComponent(reference, options)
      input = current
      props = () => split(current().all, false)
      on = () => split(current().all, true)
    }
    const plain = '[remote]="remote" [props]="props()" [on]="on()" [ssr]="input().ssr"'
    Component({
      selector: 'test-host',
      imports: [MfecpRemote],
      template: input.slots
        ? `<mfecp-remote ${plain}>
            <ng-template #fallback><i>loading</i></ng-template>
            <ng-template #errorFallback let-error let-retry="retry"><button (click)="retry()">{{ error.code }}</button></ng-template>
          </mfecp-remote>`
        : `<mfecp-remote ${plain} />`,
    })(Host)
    const app = await createApplication({ providers: [provideZonelessChangeDetection()] })
    const ref = createComponent(Host, { environmentInjector: app.injector, hostElement: container.appendChild(document.createElement('test-host')) })
    app.attachView(ref.hostView)
    app.tick()
    return {
      set(next) {
        current.set(next)
        app.tick()
      },
      unmount: () => app.destroy(),
    }
  },
}, { observeRemotes, preloadRemoteComponent })
