declare const __MFECP_HYDRATE__: boolean | undefined

/**
 * Whether a remote needs its hydration code. The Vite plugin defines the constant as `false` when the
 * remote has no render endpoint, and the bundler then drops that code.
 */
export const HYDRATES = typeof __MFECP_HYDRATE__ === 'undefined' || __MFECP_HYDRATE__
