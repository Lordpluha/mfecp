declare module 'virtual:mfecp-assets' {
  /** URL of a file in this remote's `public/` directory, whichever page the component runs in. */
  export function publicUrl(path: string): string
}
