declare let __webpack_public_path__: string

// With `publicPath: 'auto'` it is `https://…/mfecp/assets/../`. The browser copes with that, but hydration
// compares attributes as text, and the server renders the short form.
__webpack_public_path__ = new URL(__webpack_public_path__, location.href).href

export {}
