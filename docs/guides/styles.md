# Styles

A remote is an ordinary part of the page. Its stylesheets apply to the whole page, and the stylesheets of the host
apply to the remote. There is no shadow DOM.

| Written with | Can it reach the host? |
| --- | --- |
| CSS Modules, `<style scoped>` in Vue, Svelte, Angular components | No, the build makes the selectors unique |
| A reset, `body { … }`, `:root { … }`, `h1 { … }`, `:global(…)` | Yes |
| Class names without a scope, such as those of Tailwind or a component library | Yes, if the host uses the same names |

The other direction has no protection: `button { … }` in the host also changes the buttons of the remote.

The first check below reads the stylesheets, the second one looks at the page. The first is quick and names the
line. The second also sees styles that JavaScript adds, as Angular and CSS-in-JS do.

## Check the built stylesheets

Check the build, not the sources: only there are scoped selectors unique, and the CSS of your dependencies is included.

```sh
npm install -D stylelint
```

```js
// stylelint.config.js
export default {
  // The remote's own page may have global styles. Leave this out if the folder has only components.
  ignoreFiles: ['dist/assets/index-*.css'],
  rules: {
    // A selector without a class or an attribute. `from`, `to` and `50%` belong to keyframes.
    'selector-disallowed-list': [
      ['/^(?!(from|to|\\d+%)$)[^.[&]*$/'],
      { splitList: true, message: (selector) => `"${selector}" also matches elements of the host` },
    ],
  },
}
```

```sh
vite build && stylelint "dist/**/*.css"
```

```text
   2:1   ✖  ":root" also matches elements of the host     selector-disallowed-list
   4:1   ✖  "a:hover" also matches elements of the host   selector-disallowed-list
```

It does not find:

- classes without a scope, `.button { … }`: to stylelint they look like those of CSS Modules;
- `:is(ul, .list)`, `[hidden]` or `a[href]`, which contain a class or an attribute but still match the host;
- names that are global by nature: custom properties, `@font-face`, `@property`, and `@keyframes` outside of
  scoped styles. Give them a prefix.

## Check the page

Open a page with plain elements, read their computed styles, mount the remote, and compare. It does not depend on the
framework or the bundler:

```ts
const before = await readStyles(page)
await mountRemote(page)
expect(await readStyles(page)).toEqual(before)
```

The whole test for Playwright, with `readStyles`, is
[`styles.csr.spec.ts`](../../examples/e2e/styles.csr.spec.ts). Give the elements the class names your hosts really
use, and open the lazy parts of the component, because their stylesheets arrive later.

Every example remote passes both checks: the first in CI after each build, the second in Chromium, Firefox and WebKit.

## If a remote needs global styles

- **A reset**: write it for the root of the component, `.root :where(h1, p) { margin: 0 }`. `:where` keeps it weak, so
  that other rules still win.
- **Tailwind**: leave out its reset (Preflight) and set a prefix. Not tested here.
- **Theme**: read the custom properties of the host instead of setting your own on `:root`, see
  [Theme](environment.md#theme).
- **Protection from the host**: put the styles of the host into a cascade layer, `@layer host { … }`. Styles outside
  of layers, such as those of the remote, then win. Not tested here.
