# Custom elements compared with the MFECP boundary

Checked on 2026-12-27. "Run" means tried in Chromium 161 or with React 19.3 on Node. "Docs" means read, not run.

Custom elements are the browser's own component boundary, so MFECP has to justify not using them.

| Question | Custom elements | Source | MFECP |
| --- | --- | --- | --- |
| Two versions of a component on one page | The second `define` of a name throws. A scoped registry solves it: Chrome and Edge 146; the same page lists Safari 26 and Firefox 159, not tried here | Run, [docs](https://developer.chrome.com/blog/scoped-registries) | Modules have no global name |
| Property set before the element is defined | It shadows the class's setter, which is never called. The element must handle this | Run | The host waits, then passes the newest props to `mount` |
| Failure while mounting | An exception in `connectedCallback` reaches `window`, not the code that inserted the element | Run | One error with a code, given to the host |
| Slow or failed loading | Not covered. An undefined element is an empty box | By design | Timeout, `fallback`, `errorFallback`, retry |
| Moving the element in the page | Disconnects and connects again, so a naive element loses its state | Run | The adapter owns the element and does not move it |
| Objects as props, rendered on the server by React | Left out: `<x-card product="A" stars="5" open="">` for a component that also got an object and a list | Run | Sent to the remote as JSON |
| Server rendering of the content | Svelte calls custom elements "not generally suitable" for it | [Docs](https://svelte.dev/docs/svelte/custom-elements) | Tested in five hosts |
| Types in the host | Per framework: JSX types, or `HTMLElementTagNameMap` | [Docs](https://angular.dev/guide/elements) | One contract type for all adapters |
| Style isolation | Shadow DOM | Standard | None. This is where custom elements are better |
| Use without a framework or library | Yes | Standard | Needs `mfecp-core` |

## Conclusion

Custom elements answer how to put a component on a page. They leave open how to find, load, version and type it,
what happens on failure, and how to render it on a server. A protocol on top of them would have to define all of
this too, and would inherit the rows on properties, errors and moving.

The two combine well in one direction. A custom element of about 15 lines around `createSession` showed an MFECP
component, updated its props and passed on its event (run). A host without an adapter can use that:

```js
customElements.define('review-card', class extends HTMLElement {
  #props = {}
  #session
  set props(props) {
    this.#props = props
    this.#session?.update(props)
  }
  connectedCallback() {
    this.#session = createSession({
      target: this.appendChild(document.createElement('div')),
      props: this.#props,
      load: () => loadRemoteComponent({ manifest, name: 'ReviewCard' }),
      onEvent: (name, detail) => this.dispatchEvent(new CustomEvent(name, { detail })),
      onError: (error) => this.dispatchEvent(new CustomEvent('error', { detail: error })),
    })
  }
  disconnectedCallback() {
    this.#session.dispose()
    this.replaceChildren()
  }
})
```
