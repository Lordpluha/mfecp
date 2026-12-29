import { MfecpPlugin } from '@lordpluha/mfecp-webpack'
import { CssExtractRspackPlugin, DefinePlugin } from '@rspack/core'
import { VueLoaderPlugin } from 'rspack-vue-loader'

const mfecp = {
  name: 'reviews-rspack',
  version: '0.1.0',
  exposes: { ReviewCard: './src/mfecp/ReviewCard.expose.ts' },
  server: '/api/mfecp',
  origin: 'http://localhost:4281',
  // The public demo serves this remote from a folder.
  base: process.env.PUBLIC_BASE,
}

// Leaves the files in `public/` alone.
const url = { filter: (path) => !path.startsWith('/') }

const common = (server) => ({
  resolve: {
    extensions: ['.ts', '.js'],
    // Only for this workspace: the linked MFECP package has a Vue of its own for development.
    alias: { vue$: `${import.meta.dirname}/node_modules/vue` },
  },
  module: {
    rules: [
      { test: /\.vue$/, loader: 'rspack-vue-loader', options: { experimentalInlineMatchResource: true } },
      { test: /\.ts$/, loader: 'builtin:swc-loader', options: { jsc: { parser: { syntax: 'typescript' }, target: 'es2022' } }, type: 'javascript/auto' },
      { test: /\.css$/, use: [{ loader: CssExtractRspackPlugin.loader, options: { emit: !server } }, { loader: 'css-loader', options: { url } }], type: 'javascript/auto' },
      { test: /\.svg$/, type: 'asset/resource' },
    ],
  },
})
const plugins = (filename) => [
  new VueLoaderPlugin(),
  new CssExtractRspackPlugin({ filename }),
  new DefinePlugin({ __VUE_OPTIONS_API__: 'false', __VUE_PROD_DEVTOOLS__: 'false', __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: 'false' }),
]
const FILES = 'assets/[name]-[contenthash:8].css'

export default [
  // The remote's own page.
  { ...common(false), entry: './src/main.ts', output: { path: `${import.meta.dirname}/dist`, assetModuleFilename: 'app/[name][ext]', filename: 'app/main.js' }, plugins: plugins('app/[name].css') },
  // The components for hosts, and what renders them on the server.
  { name: 'components', ...common(false), output: { path: `${import.meta.dirname}/dist/mfecp` }, plugins: [...plugins(FILES), new MfecpPlugin(mfecp)] },
  { ...common(true), target: 'node', output: { path: `${import.meta.dirname}/dist-server` }, plugins: [...plugins(FILES), new MfecpPlugin(mfecp)] },
]
