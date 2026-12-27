---
name: verify
description: Check a change in the MFECP repository before calling it done. Use after editing packages, examples, the spec or the Vite plugin, to pick the right test suites and read their failures.
---

# Verify a change

1. `pnpm build:packages`. Examples run the built output; a skipped build tests the old code.
2. `pnpm typecheck && pnpm test`. After a change in a package, also
   `pnpm --filter @lordpluha/mfecp-<package> test:mutation`: each survivor is
   behaviour that no unit test checks. Add a test for it, or remove the code if nothing needs it. Suppress a
   mutant only with a reason.
3. Pick the browser suites:

| Changed | Suites |
| --- | --- |
| `packages/core`, `packages/vite` | all |
| `packages/webpack` | `e2e:csr` and `e2e:ssr` with `-g "webpack\|rspack"`, `pnpm test:install` |
| An adapter | `e2e:csr` and `e2e:ssr` |
| Anything about CORS, images or HMR | the affected suite, in both `e2e` and `e2e:dev` |
| The protocol, the loader, the session or the render endpoint | also `pnpm test:skew` |
| `exports`, `files` or dependencies of a package | `pnpm test:install` |

   Run `pnpm build` first for `e2e`: it serves built examples, remotes included. Static pages (SSG, ISR)
   exist only there.
   Narrow a run with `-g`, for example `pnpm --filter @poc/e2e e2e:csr -g "vue in react"`.

4. Report what ran and what did not.

## Reading failures

- **Works in production, fails in development, or the reverse**: the modes differ in asset URLs, CSS delivery
  and Strict Mode. Look at the failing request's origin first.
- **An image or chunk requested from the host's port**: an asset URL lost the remote's origin.
- **Invalid hook call, or two copies of a framework**: a linked package brought its own; see `resolve.dedupe`
  in the example configs.
- **Fails now and then**: find the cause before you retry or raise a timeout.
