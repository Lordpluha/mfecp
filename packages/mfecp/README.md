# mfecp

The command line tool of [MFECP](https://lordpluha.github.io/mfecp/), under the name of its command. It runs
[`@lordpluha/mfecp-cli`](https://www.npmjs.com/package/@lordpluha/mfecp-cli) and contains nothing else.

```sh
npx mfecp check https://reviews.example.com/mfecp/manifest.json dist/mfecp/manifest.json
```

In a project, install `@lordpluha/mfecp-cli` as a dev dependency. It has the same command, and your lockfile then
decides the version.

Proof of concept: the API may change in any 0.x release.
