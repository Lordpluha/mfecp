# webpack and Rspack

`@lordpluha/mfecp-webpack` builds remotes with webpack 5 and Rspack 2. It is one plugin for both. A host needs no
plugin, whatever its bundler.

Tested: React with webpack ([`remotes/webpack`](../../examples/remotes/webpack)) and Vue with Rspack
([`remotes/rspack`](../../examples/remotes/rspack)), in every example host, client-side and server-rendered. Svelte
and Angular with these bundlers, `webpack serve` and `rspack dev` have not been tested.

## Build the components

Export an array of configurations: that of your app as before, and one for the components with the same rules.

```js
// webpack.config.js
import { MfecpPlugin } from '@lordpluha/mfecp-webpack'
import MiniCssExtractPlugin from 'mini-css-extract-plugin'

const mfecp = {
  name: 'reviews',
  version: '1.0.0',
  exposes: { ReviewCard: './src/mfecp/ReviewCard.expose.ts' },
}

const components = {
  resolve,
  module: { rules },
  output: { path: `${import.meta.dirname}/dist/mfecp` },
  plugins: [
    new MiniCssExtractPlugin({ filename: 'assets/[name]-[contenthash:8].css' }),
    new MfecpPlugin(mfecp),
  ],
}

export default [app, components]
```

For Rspack, take `CssExtractRspackPlugin` from `@rspack/core`. The rest is the same.

The plugin sets the entries, the ES module output and the file names, and writes `manifest.json` and the types.
Settings of your own win, except `entry` and `output.module`. Serve the output under `/mfecp/`, with
[CORS headers](cors.md).

- **Stylesheets must be extracted.** `style-loader` puts them into the page on its own: they are then missing in
  the manifest, and hosts do not wait for them.
- `css-loader` looks for `url(/logo.svg)` on the disk. If it is a file of your public folder, exclude it:
  `url: { filter: (path) => !path.startsWith('/') }`.

## Images

Imported images work without setup. For files of the public folder:

```ts
import { publicUrl } from '@lordpluha/mfecp-webpack/assets'

publicUrl('/flags/eu.svg') // https://reviews.example.com/flags/eu.svg
```

If the app is not at the root of its domain, set the plugin's option `base`.

## Server rendering

Add `server` and `origin` to the options, and a third configuration with `target: 'node'`:

```js
const mfecp = {
  // name, version, exposes
  server: '/api/mfecp',
  origin: 'https://reviews.example.com',
}

const server = {
  target: 'node',
  resolve,
  module: { rules: rulesWithoutEmittedCss },
  output: { path: `${import.meta.dirname}/dist-server` },
  plugins: [new MiniCssExtractPlugin(), new MfecpPlugin(mfecp)],
}
```

`dist-server/server.js` exports `handler`, from a Fetch API `Request` to a `Response`. Call it at
`/api/mfecp/<name>`. In the rule for stylesheets, pass `emit: false` to the extracting loader, because the browser
build has already written them. Everything else must be equal in both builds, or the class names in the HTML do not
match the stylesheet.

What a host does with the HTML: [Server rendering](ssr.md).

## Development

Run the build with `--watch` and reload the host's page after a change. Updates in place (HMR) work only with the
[Vite plugin](frameworks.md).
