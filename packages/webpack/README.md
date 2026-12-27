# @lordpluha/mfecp-webpack

webpack 5 and Rspack 2 plugin for MFECP remotes: builds the exposed components with a manifest, and the handler of
the render endpoint. A host does not need it.

## Install

```sh
npm install @lordpluha/mfecp-react # or mfecp-vue
npm install -D @lordpluha/mfecp-webpack
```

The packages are on GitHub Packages, which needs a one-time setup and a token: [Installation](https://github.com/Lordpluha/mfecp/blob/develop/docs/guides/installation.md).

## Configure

The components get a configuration of their own, next to that of the app. It needs the same rules:

```js
// webpack.config.js
import { MfecpPlugin } from '@lordpluha/mfecp-webpack'

const components = {
  output: { path: `${import.meta.dirname}/dist/mfecp` },
  module: { rules },
  plugins: [
    new MfecpPlugin({
      name: 'reviews',
      version: '1.0.0',
      exposes: { ReviewCard: './src/mfecp/ReviewCard.expose.ts' },
    }),
  ],
}

export default [app, components]
```

Serve the output under `/mfecp/`. The manifest is then at `/mfecp/manifest.json`.

Full configurations with stylesheets and server rendering, and what has been tested:
[webpack and Rspack](https://github.com/Lordpluha/mfecp/blob/develop/docs/guides/webpack.md).

Proof of concept: the API may change in any 0.x release.
