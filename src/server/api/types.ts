import type { UserDefaultInfo } from '../models'

export interface UploadedFile {
  fieldName: string
  filename: string
  mimeType: string
  /** Absolute path of the temporary file on disk. */
  path: string
  size: number
}

/**
 * Per-request context handed to every API handler.
 *
 * Mirrors the Koa `ctx` surface used by the original controllers:
 * `ctx.request.params`, `ctx.request.params.data`, `ctx.request.user`,
 * `ctx.request.date`, `ctx.request.files` and `ctx.ip`.
 */
export interface ApiContext {
  request: Request
  url: URL
  /** `?key=value` pairs; repeated keys become arrays (like Koa's query parser). */
  query: Record<string, string | string[]>
  /** Parsed body: JSON object or multipart text fields. */
  body: Record<string, unknown>
  /**
   * Merged top-level request params (`{ ...query, ...body }`), i.e. the legacy
   * `ctx.request.params`. Endpoint arguments live in `params.data`.
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  params: Record<string, any>
  /** Convenience accessor for the legacy `params.data` payload. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  data: any
  /** Present when `params.userid` resolves to an existing user. */
  user?: UserDefaultInfo
  date: number
  version?: string
  ip?: string
  files: UploadedFile[]
  headers: Headers
}

export type ApiHandler = (ctx: ApiContext) => Promise<unknown> | unknown

export interface RouteMethods {
  GET?: ApiHandler
  POST?: ApiHandler
}

/** Path (without the leading `/api/`) -> method handlers. */
export type RouteTable = Record<string, RouteMethods>
