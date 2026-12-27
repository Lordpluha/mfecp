export type MfecpErrorCode =
  | 'MANIFEST_UNAVAILABLE'
  | 'MANIFEST_INVALID'
  | 'PROTOCOL_UNSUPPORTED'
  | 'COMPONENT_UNKNOWN'
  | 'CONTRACT_MISMATCH'
  | 'ORIGIN_REFUSED'
  | 'ENTRY_UNAVAILABLE'
  | 'ENTRY_INVALID'
  | 'TIMEOUT'
  | 'REMOTE_FAILED'
  | 'RENDER_FAILED'

export class MfecpError extends Error {
  readonly code: MfecpErrorCode

  constructor(code: MfecpErrorCode, message: string, cause?: unknown) {
    super(`[${code}] ${message}`, { cause })
    this.name = 'MfecpError'
    this.code = code
  }
}

export const toMfecpError = (error: unknown): MfecpError =>
  error instanceof MfecpError
    ? error
    : new MfecpError('REMOTE_FAILED', error instanceof Error ? error.message : String(error), error)
