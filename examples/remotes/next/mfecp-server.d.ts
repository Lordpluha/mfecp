// The file exists only after `pnpm build:mfecp`.
declare module '*/.mfecp/server.js' {
  export const handler: (request: Request) => Promise<Response>
}
