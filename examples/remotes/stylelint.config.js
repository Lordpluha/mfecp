// Checks the built stylesheets of the remotes. See docs/guides/styles.md
export default {
  rules: {
    // A selector without a class or an attribute. `from`, `to` and `50%` belong to keyframes.
    'selector-disallowed-list': [
      ['/^(?!(from|to|\\d+%)$)[^.[&]*$/'],
      { splitList: true, message: (selector) => `"${selector}" also matches elements of the host` },
    ],
  },
}
