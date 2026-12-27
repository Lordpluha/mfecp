# Releasing and installing

Packages go to GitHub Packages as **private** packages of the `Lordpluha` account.
The registry requires the scope to match the owner, hence `@lordpluha/mfecp-*`. A public release under
`@mfecp/*` would need a GitHub organization or an npm scope of that name, and would change every import.

## Release

Work is merged into `develop`. `master` holds only released code.

1. With each change to a package, run `pnpm changeset` and commit the generated file.
2. Run the **[release] Cut Release PR** workflow. It applies the changesets, runs all checks and opens
   `chore(release): vX.Y.Z` into `master`. With `dry_run` it only prints the result.
3. Merge it. **[release] Publish** publishes the packages, then creates the tag and the GitHub Release.
4. Merge the back-merge pull request into `develop`. The next cut is refused until you do.

Merge the pull requests of steps 3 and 4 with a merge commit, not a squash.

All packages share one version, which is also the version in the root `package.json`. If publishing fails,
re-run the workflow: published versions are skipped, and the tag is created last.

The cut workflow needs *Settings, Actions, General, Allow GitHub Actions to create and approve pull requests*.

## Install in another project

Commit this `.npmrc` in the project. It contains no secret:

```ini
@lordpluha:registry=https://npm.pkg.github.com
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
      scope: '@lordpluha'
  - run: pnpm install --frozen-lockfile
    env:
      NODE_AUTH_TOKEN: ${{ secrets.GITHUB_TOKEN }}
```

Then: `pnpm add @lordpluha/mfecp-react` in a host, plus `pnpm add -D @lordpluha/mfecp-vite` in a Vite remote.
