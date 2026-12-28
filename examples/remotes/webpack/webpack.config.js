import { MfecpPlugin } from '@lordpluha/mfecp-webpack'
import MiniCssExtractPlugin from 'mini-css-extract-plugin'

const mfecp = {
  name: 'reviews-webpack',
  version: '0.1.0',
  exposes: { ReviewCard: './src/mfecp/ReviewCard.expose.ts' },
  server: '/api/mfecp',
  origin: 'http://localhost:4271',
  // The public demo serves this remote from a folder.
  base: process.env.PUBLIC_BASE,
}

// Leaves the files in `public/` alone.
const url = { filter: (path) => !path.startsWith('/') }

/** All builds need the same rules, or the class names in server-rendered HTML do not match the stylesheets. */
const common = (server) => ({
  resolve: {
    extensions: ['.tsx', '.ts', '.js'],
    // Only for this workspace: the linked MFECP package has a React of its own for development.
    alias: { react: `${import.meta.dirname}/node_modules/react`, 'react-dom': `${import.meta.dirname}/node_modules/react-dom` },
  },
  module: {
    rules: [
      {
        test: /\.tsx?$/,
        loader: 'swc-loader',
        options: { jsc: { parser: { syntax: 'typescript', tsx: true }, transform: { react: { runtime: 'automatic' } }, target: 'es2022' } },
      },
      {
        test: /\.css$/,
        use: [
          { loader: MiniCssExtractPlugin.loader, options: { emit: !server } },
          { loader: 'css-loader', options: { url, modules: { namedExport: false } } },
        ],
      },
      { test: /\.svg$/, type: 'asset/resource' },
    ],
  },
})
const css = () => new MiniCssExtractPlugin({ filename: 'assets/[name]-[contenthash:8].css' })

export default [
  // The remote's own page.
  { ...common(false), entry: './src/main.tsx', output: { path: `${import.meta.dirname}/dist`, assetModuleFilename: 'app/[name][ext]', filename: 'app/main.js' }, plugins: [new MiniCssExtractPlugin({ filename: 'app/[name].css' })] },
  // The components for hosts, and what renders them on the server.
  { name: 'components', ...common(false), output: { path: `${import.meta.dirname}/dist/mfecp` }, plugins: [css(), new MfecpPlugin(mfecp)] },
  { ...common(true), target: 'node', output: { path: `${import.meta.dirname}/dist-server` }, plugins: [css(), new MfecpPlugin(mfecp)] },
]
