/** Absolute URL of the folder that the plugin's output is served from. Set by the bundler. */
declare const __webpack_public_path__: string
/** Set by the plugin. Missing in the remote's own pages, which are built without it. */
declare const __MFECP_BASE__: string

/** URL of a public file of this remote, whichever page the component runs in. */
export function publicUrl(path: string): string {
  const file = path.replace(/^\/+/, '')
  if (typeof __MFECP_BASE__ === 'undefined') return `/${file}`
  return new URL(file, new URL(__MFECP_BASE__, __webpack_public_path__)).href
}
