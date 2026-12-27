# Prior art

Checked on 2026-12-27 against public documentation and source. Nothing here was benchmarked or run.
"Not documented" means not found on the pages read.

| Project | Covers | Gap relative to MFECP |
| --- | --- | --- |
| [single-spa parcels](https://single-spa.js.org/docs/parcels-api) | Framework-neutral `mount`/`unmount`, optional `bootstrap`/`update` | Prop replacement semantics, ordering, events, types and versions not documented |
| [Module Federation Bridge](https://github.com/module-federation/core/tree/main/packages/bridge) | `render`/`destroy` for React and Vue 3 | From the source: the React host passes prop changes on, the Vue host does not |
| [Module Federation for Next.js](https://module-federation.io/integrations/framework/nextjs.html) | Pages Router | App Router not supported; [in maintenance](https://github.com/module-federation/core/issues/3153) |
| [WU Framework](https://www.wu-framework.com/docs/framework/api-adapters/) | Many adapters, live props, SSR, typed and versioned *service* contracts | No typed component props found; the Svelte 5 adapter has no `update` |
| Custom elements with a [manifest and generated wrappers](https://github.com/wc-toolkit/react-wrappers) | Browser standard, typed wrappers | No loading, version or error model. [Compared in detail](custom-elements.md) |
| [next-federation](https://github.com/tariqule/next-federation) 0.5.0 | Next.js App Router, Turbopack, SSR, [island protocol](https://github.com/tariqule/next-federation/blob/main/docs/protocol/v1.md) | React only: the envelope requires a React payload. Six weeks old, one main author |
| [qiankun](https://www.qiankunjs.com/concepts/lifecycle-and-props) | Loads micro-apps, also as page regions; passes props to `mount` and to an optional `update` | `update` exists only if the micro-app exports it; generic prop types, no event contract and no server rendering found |
| [Mitosis](https://github.com/BuilderIO/mitosis) | Compiles one component source to many frameworks | Solves another problem: sharing source, not combining separate deployments |

Not reviewed yet: Native Federation, whose documentation could not be loaded. JORVEL and Tuvix.js did not appear in the one
search made for them.

## Ideas worth adopting from next-federation

Build-pinned URLs with retention of old builds, signed descriptors before any server-side execution,
stable error codes, and holding updates until hydration has finished.
