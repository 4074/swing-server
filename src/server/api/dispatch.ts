import { config } from '../config'
import { connectDB } from '../db'
import { User } from '../models'
import { createRequestLog } from '../utils/logger'
import { parseRequest } from './request'
import {
  ApiError,
  jsonResponse,
  methodNotAllowed,
  notFound,
  textResponse,
} from './response'
import { routes } from './routes'
import type { ApiContext } from './types'
import Utils from '../utils/utils'

/** Apple app-site-association payload (served without touching the database). */
const APPLE_APP_SITE_ASSOCIATION = {
  appID: 'A7SERSCQNW.name.4074.poetry',
  paths: ['/poetry/*'],
}

/** Routes that must not require a database connection. */
const NO_DB_ROUTES = new Set(['health'])

/** Public routes that never require the legacy appkey guard. */
const NO_APPKEY_ROUTES = new Set(['health'])

const SENSITIVE_KEY = /password|passwd|pwd|token|secret|code/i

function sanitizeForLog(value: unknown, depth = 0): unknown {
  if (depth > 4 || value === null || typeof value !== 'object') return value
  if (Array.isArray(value)) return value.map((item) => sanitizeForLog(item, depth + 1))

  const result: Record<string, unknown> = {}
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    result[key] = SENSITIVE_KEY.test(key) ? '***' : sanitizeForLog(item, depth + 1)
  }
  return result
}

function getClientIp(request: Request): string | undefined {
  const forwarded = request.headers.get('x-forwarded-for')
  if (forwarded) return forwarded.split(',')[0]?.trim()
  return request.headers.get('x-real-ip') ?? undefined
}

async function resolveUser(ctx: ApiContext): Promise<void> {
  const raw = ctx.params.userid
  if (raw === undefined || raw === null || raw === '') return

  const userId = Number(raw)
  if (!Number.isFinite(userId)) return

  const user = await User.findOne({ id: userId })
  if (user) {
    ctx.user = user.getDefaultInfo()
  }
}

/**
 * Shared `appkey` guard.
 *
 * The original Koa router overwrote the incoming key before comparing it, so
 * the guard never fired. To stay compatible with existing clients the check is
 * opt-in (`APP_KEY_REQUIRED=true`); the Apple association endpoint is always
 * exempt so Apple can fetch it without credentials.
 */
function assertAppKey(ctx: ApiContext): void {
  if (!config.appkeyRequired) return
  if (ctx.params.appkey !== config.appkey) {
    throw new ApiError(403, 'Forbidden')
  }
}

function errorResponse(error: unknown): Response {
  if (error instanceof ApiError) {
    if (error.expose) {
      return textResponse(error.message || 'Error', error.status)
    }
    console.error('[api] request failed:', error)
    return textResponse('Internal Server Error', error.status)
  }

  console.error('[api] unhandled error:', error)
  return textResponse('Internal Server Error', 500)
}

/**
 * Entry point for every `/api/**` request.
 *
 * Replaces Koa's middleware stack: parse request -> build context -> log ->
 * route -> load user -> guard -> handler -> JSON response.
 */
export async function dispatchApi(request: Request, segments: string[]): Promise<Response> {
  const routePath = segments.join('/')
  const method = request.method.toUpperCase()

  // Apple app-site-association (available for any /api/apple/* path).
  if (segments[0] === 'apple') {
    if (method !== 'GET') return methodNotAllowed(['GET'])
    return jsonResponse(APPLE_APP_SITE_ASSOCIATION)
  }

  let parsed
  try {
    parsed = await parseRequest(request)
  } catch (error) {
    return errorResponse(error)
  }

  const url = new URL(request.url)
  const ctx: ApiContext = {
    request,
    url,
    query: parsed.query,
    body: parsed.body,
    params: { ...parsed.query, ...parsed.body },
    data: undefined,
    date: Date.now(),
    version: undefined,
    ip: getClientIp(request),
    files: parsed.files,
    headers: request.headers,
  }
  ctx.data = ctx.params.data

  const rawDate = ctx.params.date
  ctx.date =
    typeof rawDate === 'number' && Number.isFinite(rawDate)
      ? rawDate
      : rawDate
        ? Number(rawDate) || Date.now()
        : Date.now()
  if (typeof ctx.params.version === 'string') {
    ctx.version = ctx.params.version
  }

  const logHandle = createRequestLog(url.pathname, {
    ...(sanitizeForLog(ctx.params) as Record<string, unknown>),
    ip: ctx.ip,
    method,
  })

  try {
    const route = routes[routePath]
    if (!route) return notFound()

    const handler = route[method as 'GET' | 'POST']
    if (!handler) return methodNotAllowed()

    if (!NO_DB_ROUTES.has(routePath)) {
      await connectDB()
      await resolveUser(ctx)
    }

    if (!NO_APPKEY_ROUTES.has(routePath)) {
      assertAppKey(ctx)
    }

    const payload = await handler(ctx)
    if (payload === undefined) return notFound()

    return jsonResponse(payload)
  } catch (error) {
    return errorResponse(error)
  } finally {
    logHandle.finish()
  }
}

/** Re-exported for tests. */
export const internals = { sanitizeForLog, resolveUser, assertAppKey, Utils }
