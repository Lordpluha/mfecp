# Size

Measured on 2026-12-27 with the review card of `examples`. Sizes are gzipped unless noted.

## Where the bytes are

| Stage | React | Vue | Svelte | Angular |
| --- | --- | --- | --- | --- |
| npm download of the adapter | 8 KB | 8 KB | 8 KB | 10 KB |
| Added to the host's bundle, once for all remotes | 2.5 KB | 2.5 KB | 2.7 KB | 3.4 KB |
| Adapter in the remote | 0.6 KB | 0.5 KB | 0.6 KB | 0.7 KB |
| The framework in the remote | 58.6 KB | 27.3 KB | 16.6 KB | 39.9 KB |
| First visit: all scripts of the remote's build | 61 KB | 30 KB | 20 KB | 44 KB |
| Next visit after a release of the component | 3 KB | 3 KB | 3 KB | 4 KB |

A host installs its adapter and `mfecp-core` (12 KB) and no third-party package, except `tslib` for Angular.
Almost everything a visitor downloads is the remote's own copy of its framework.

## What the plugin does for you

- **The framework gets a file of its own**, `framework-<hash>.js`. A release that only changes components keeps
  its hash, so browsers keep their copy. Set `build.rolldownOptions.output.codeSplitting` to replace this.
- **Hydration code is left out** if the remote has no `server` option. That saves 2 KB in Vue and 13 KB in Angular; in React it is
  part of `react-dom` and cannot be removed.
- **Components of one remote share their framework.** Only different remotes load it twice.

## What you can do

1. **Serve compressed files.** React's 190 KB become 59 KB with gzip. Many servers, Nitro and nginx among
   them, do not compress by default.
2. **Cache `/assets/` forever**, or the separate framework file brings nothing. See [CORS and deployment](cors.md).
3. **Put components of one team into one remote** instead of one remote each.
4. **Load rare parts on demand** with `import()`. Lazy chunks work across origins.
5. **Vue without the Options API:** `define: { __VUE_OPTIONS_API__: 'false' }` takes the framework from 27.3 to
   24.2 KB. Only if no component or library in the remote uses that API.
6. **Server rendering:** a rendered component is in the page twice, as HTML and as data for hydration. For the
   review card that is 3.8 KB, or 0.6 KB compressed. Use it for what is visible first.

7. **Load before the click.** Size matters less if the download starts earlier:

   ```tsx
   import { createRemoteComponent, preloadRemoteComponent } from '@lordpluha/mfecp-react/host'
   const reference = { manifest, name: 'Support' }
   const Support = createRemoteComponent<SupportContract>(reference)

   <button onPointerEnter={() => preloadRemoteComponent(reference)} onClick={open}>Help</button>
   ```

## Not solved: sharing a framework between remotes

Two React remotes load React twice, about 59 KB each. Sharing would tie their versions together, which is what
separate deployments avoid, so it needs a design of its own. It is an open question of the
[protocol draft](../../spec/draft-0.md#open-questions).
