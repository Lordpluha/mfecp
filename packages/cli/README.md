# @lordpluha/mfecp-cli

Brings the contract of a deployed MFECP remote into a host, and finds incompatible changes before users do.

## Install

```sh
npm install -D @lordpluha/mfecp-cli
```

The packages are on GitHub Packages, which needs a one-time setup and a token: [Installation](https://github.com/Lordpluha/mfecp/blob/develop/docs/guides/installation.md).

## Use

```sh
# Write typed contracts and references into the host's source
npx mfecp pull https://reviews.example.com/mfecp/manifest.json --out src/remotes/reviews.ts

# Fail if a host written for the first contract would break with the second
npx mfecp check src/remotes/reviews.ts https://reviews.example.com/mfecp/manifest.json
```

The remote publishes the types if it is built with
[`@lordpluha/mfecp-vite`](https://github.com/Lordpluha/mfecp/blob/develop/docs/reference.md#lordpluhamfecp-vite) and written in TypeScript.

[Guide with all rules](https://github.com/Lordpluha/mfecp/blob/develop/docs/guides/contracts.md). `describeExposed`, `pull` and `check` can also be imported.

Proof of concept: the API may change in any 0.x release.
