# Installation

The packages are private and live in GitHub Packages. Two things are needed: the registry for the
`@lordpluha` scope, and a token.

| Role | Packages |
| --- | --- |
| Host | the adapter of its framework |
| Remote | the adapter of its framework, plus `@lordpluha/mfecp-vite` as a dev dependency |

Requirements: Node 22.12 or later for Vite 8, and an ESM project. The repository's own tests run on Node 24.

## 1. Registry

**npm, pnpm, Yarn 1 and Bun** read `.npmrc`. Commit it, it holds no secret:

```ini
@lordpluha:registry=https://npm.pkg.github.com
```

**Yarn 2 and later** reads `.yarnrc.yml` instead:

```yaml
npmScopes:
  lordpluha:
    npmRegistryServer: "https://npm.pkg.github.com"
    npmAuthToken: "${GITHUB_PACKAGES_TOKEN}"
```

## 2. Token

Create a classic personal access token with only the `read:packages` scope. GitHub Packages does not accept
fine-grained tokens for npm. Keep it out of the project:

```sh
npm config set //npm.pkg.github.com/:_authToken <token> --location=user
```

npm, pnpm, Yarn 1 and Bun read the file this writes, `~/.npmrc`. For Yarn 2 and later, set the environment
variable `GITHUB_PACKAGES_TOKEN` from the example above.

## 3. Install

| | Host in React | Vite remote in React |
| --- | --- | --- |
| npm | `npm install @lordpluha/mfecp-react` | `npm install -D @lordpluha/mfecp-vite` |
| pnpm | `pnpm add @lordpluha/mfecp-react` | `pnpm add -D @lordpluha/mfecp-vite` |
| Yarn | `yarn add @lordpluha/mfecp-react` | `yarn add -D @lordpluha/mfecp-vite` |
| Bun | `bun add @lordpluha/mfecp-react` | `bun add -d @lordpluha/mfecp-vite` |

Replace `react` with `vue`, `svelte` or `angular` as needed.

`pnpm test:install` in this repository installs the packages with npm, pnpm, Yarn 1, Yarn 4 (Plug'n'Play)
and Bun, then builds a remote and renders it. It covers the React, Vue, Svelte and Vite packages but not Angular, and uses
a local registry without a token.

## A fresh release is not found

Package managers can hold back versions that were published very recently. Yarn 4 then reports that all
versions are *quarantined*. Approve this scope:

```yaml
# .yarnrc.yml
npmPreapprovedPackages: ["@lordpluha/*"]
```

```yaml
# pnpm-workspace.yaml
minimumReleaseAgeExclude: ["@lordpluha/*"]
```

## GitHub Actions of another repository

In each package's settings, open *Manage Actions access* and add the repository with the Read role. Then:

```yaml
permissions:
  contents: read
  packages: read
steps:
  - uses: actions/setup-node@v7
    with:
      registry-url: https://npm.pkg.github.com
      scope: '@lordpluha'
  - run: npm ci
    env:
      NODE_AUTH_TOKEN: ${{ secrets.GITHUB_TOKEN }}
```

## Troubleshooting

| Message | Cause |
| --- | --- |
| `401 Unauthorized` | No token, or it is expired |
| `403 Forbidden` | The token lacks `read:packages`, or the account has no access to the package |
| `404 Not Found` on `registry.npmjs.org` | The scope is not mapped to GitHub Packages |
