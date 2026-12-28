# Images and static files

A remote's component runs on a page of another origin. A URL like `/logo.svg` in its markup would ask the
*host* for the file. This table says what to use instead:

| File | Write | Works |
| --- | --- | --- |
| Imported image, font or video | `import star from './star.svg'`, then `src={star}` | yes |
| `url()` in CSS, relative | `url('./paper.svg')` | yes |
| `url()` in CSS, from `public/` | `url('/stamp.svg')` | yes |
| File in `public/`, from code or markup | `publicUrl('flags/eu.svg')` | yes |
| File in `public/`, as a plain string | `src="/flags/eu.svg"` | **no**, resolves to the host |
| Lazy chunk with its own CSS | `import('./Details')` | yes |

Prefer imports. Vite then checks that the file exists and gives it a hashed name that can be cached forever.
Use `public/` for files whose name is only known at runtime, such as `flags/${country}.svg`.

## `publicUrl`

```tsx
import { publicUrl } from 'virtual:mfecp-assets'

<img src={publicUrl(`flags/${country}.svg`)} alt={country} />
```

It returns the URL on the remote's origin, in development, in production, on the server, and when the remote
runs as an app of its own. The Vite plugins of `@lordpluha/mfecp-vite` provide it.
With webpack and Rspack, import it from `@lordpluha/mfecp-webpack/assets` instead.

For its types, add this to the tsconfig: `"types": ["vite/client", "@lordpluha/mfecp-vite/client"]`.

With `mfecpBuild`, `publicUrl` assumes that the app is served from `/`. If it is not, set the `base` option.

## Angular

Angular's compiler leaves `url()` in component styles alone, so bind images instead:

```ts
protected readonly paper = `url("${paper}")`   // import paper from './paper.svg'
// template: [style.background-image]="paper"
```

## Development

The plugin sets Vite's `server.origin`, so that image URLs point at the remote's dev server. It does not do
that when you set `server.host`, since it cannot know which name other machines use. Set `server.origin` then.

## CORS for files

Plain `<img>` and CSS background images need no CORS. Fonts, ES modules, stylesheets loaded with
`crossorigin`, and images read through a canvas do. The simplest way is to allow all static files at once, see
[CORS and deployment](cors.md).
