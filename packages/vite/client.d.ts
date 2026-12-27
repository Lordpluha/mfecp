declare module 'virtual:mfecp-assets' {
  /** URL of a file in this remote's `public/` directory, whichever page the component runs in. */
  export function publicUrl(path: string): string
}

declare module 'virtual:mfecp-server' {
  /** Renders the exposed components. Mount it at the path given as `server`. */
  export const handler: (request: Request) => Promise<Response>
  export default handler
}
