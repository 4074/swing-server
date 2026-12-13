import Utils, { type ApiEnvelope } from '@swing/core/utils/utils'

/** Error type understood by the dispatcher (Koa `ctx.throw` equivalent). */
export class ApiError extends Error {
  status: number
  expose: boolean

  constructor(status: number, message: string, expose = status < 500) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.expose = expose
  }
}

export function badRequest(message = 'params not enough'): never {
  throw new ApiError(400, message)
}

export function forbidden(message = 'Forbidden'): never {
  throw new ApiError(403, message)
}

/** JSON response, matching Koa's `ctx.body = object` behaviour. */
export function jsonResponse(payload: unknown, init: ResponseInit = {}): Response {
  const headers = new Headers(init.headers)
  if (!headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json; charset=utf-8')
  }
  return new Response(JSON.stringify(payload), { ...init, headers })
}

/** Plain text response, matching Koa's `ctx.body = 'text'` behaviour. */
export function textResponse(message: string, status = 200, init: ResponseInit = {}): Response {
  const headers = new Headers(init.headers)
  if (!headers.has('Content-Type')) {
    headers.set('Content-Type', 'text/plain; charset=utf-8')
  }
  return new Response(message, { ...init, headers, status })
}

export function okJson<T>(data: T): Response {
  return jsonResponse(Utils.jsonit(data))
}

export function notFound(): Response {
  return textResponse('Not Found', 404)
}

export function methodNotAllowed(allowed: string[] = ['GET', 'POST']): Response {
  return textResponse('Method Not Allowed', 405, { headers: { Allow: allowed.join(', ') } })
}

export { Utils }
export type { ApiEnvelope }
