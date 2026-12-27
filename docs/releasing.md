# Releasing

Packages go to GitHub Packages as public packages of the `Lordpluha` account.
The registry requires the scope to match the owner, hence `@lordpluha/mfecp-*`. A public release under
`@mfecp/*` would need a GitHub organization or an npm scope of that name, and would change every import.
How to install them: [Installation](guides/installation.md).

## Release

Work is merged into `develop`. `master` holds only released code.

1. With each change to a package, run `pnpm changeset` and commit the generated file.
2. Run the **[release] Cut Release PR** workflow. It applies the changesets, runs all checks and opens
   `chore(release): vX.Y.Z` into `master`. With `dry_run` it only prints the result.
3. Merge it. **[release] Publish** publishes the packages, then creates the tag and the GitHub Release.
4. Merge the back-merge pull request into `develop`. The next cut is refused until you do.

Merge the pull requests of steps 3 and 4 with a merge commit, not a squash.

The rules of `master` and `develop` require green checks. GitHub does not run them for a pull request that a workflow has
opened. Close the pull request and open it again: CI then runs in your name. Starting CI from the workflow does not help,
because the rules do not count a run that does not belong to the pull request.

All packages share one version, which is also the version in the root `package.json`. If publishing fails,
re-run the workflow: published versions are skipped, and the tag is created last.

The cut workflow needs *Settings, Actions, General, Allow GitHub Actions to create and approve pull requests*.
