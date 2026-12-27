# Releasing and installing

Packages go to GitHub Packages as **private** packages of the `mfecp` organization.

## Release

1. Set the same new `version` in every `packages/*/package.json`, and merge it to `main`.
2. Tag that commit: `git tag v0.1.0 && git push origin v0.1.0`.

CI runs all checks, compares the tag with the versions and publishes with the workflow's own token.

## Install in another project

Commit this `.npmrc` in the project. It contains no secret:

```ini
@mfecp:registry=https://npm.pkg.github.com
```

**On a developer machine**, create a classic personal access token with only `read:packages`
(GitHub Packages does not accept fine-grained tokens for npm), then store it in your user config:

```sh
npm config set //npm.pkg.github.com/:_authToken <token> --location=user
```

**In GitHub Actions of another repository**, open each package's settings, then *Manage Actions access*,
and add that repository with the Read role. In the workflow:

```yaml
permissions:
  contents: read
  packages: read
steps:
  - uses: actions/setup-node@v7
    with:
      registry-url: https://npm.pkg.github.com
      scope: '@mfecp'
  - run: pnpm install --frozen-lockfile
    env:
      NODE_AUTH_TOKEN: ${{ secrets.GITHUB_TOKEN }}
```

Then: `pnpm add @mfecp/react` in a host, plus `pnpm add -D @mfecp/vite` in a Vite remote.
