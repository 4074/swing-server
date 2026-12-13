import '@swing/core/env'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

/**
 * Shared helpers for the crawler scripts (`scripts/crawlers/*.ts`).
 *
 * The original project used `request` / `request-promise`, which is no longer
 * maintained. All crawlers use the native `fetch` implementation instead, with
 * an explicit timeout so a hung upstream cannot block a scheduled crawl
 * forever (the original had no timeout at all).
 */

/** Default per-request timeout in milliseconds. */
export const FETCH_TIMEOUT_MS = 20_000

/** User agent of a regular desktop browser (gushiwen.org). */
export const DESKTOP_USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 ' +
  '(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'

/** Mobile user agent expected by m.weibo.cn. */
export const MOBILE_USER_AGENT =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 ' +
  '(KHTML, like Gecko) Version/16.6 Mobile/15E148 Safari/604.1'

export interface FetchOptions {
  /** Per-request timeout in milliseconds (`AbortSignal.timeout`). */
  timeoutMs?: number
  /** Extra request headers (merged over the crawler user agent). */
  headers?: Record<string, string>
}

/** Error thrown when an upstream crawler HTTP request returns a non-2xx status. */
export class HttpError extends Error {
  readonly status: number
  readonly statusText: string
  readonly url: string

  constructor(url: string, status: number, statusText: string) {
    super(`GET ${url} failed with HTTP ${status} ${statusText}`.trim())
    this.name = 'HttpError'
    this.status = status
    this.statusText = statusText
    this.url = url
  }
}

function buildHeaders(options: FetchOptions): Record<string, string> {
  return {
    'User-Agent': DESKTOP_USER_AGENT,
    ...options.headers,
  }
}

/** `fetch` a URL and return the raw `Response`. Throws `HttpError` on non-2xx responses. */
export async function fetchResponse(url: string, options: FetchOptions = {}): Promise<Response> {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(options.timeoutMs ?? FETCH_TIMEOUT_MS),
    headers: buildHeaders(options),
  })

  if (!response.ok) {
    throw new HttpError(url, response.status, response.statusText)
  }

  return response
}

/** `fetch` a URL and return its body as text. Throws `HttpError` on non-2xx responses. */
export async function fetchText(url: string, options: FetchOptions = {}): Promise<string> {
  const response = await fetchResponse(url, options)
  return response.text()
}

/** `fetch` a URL and return its body as a `Buffer` (used for image probing). */
export async function fetchBuffer(url: string, options: FetchOptions = {}): Promise<Buffer> {
  const response = await fetchResponse(url, options)
  return Buffer.from(await response.arrayBuffer())
}

/**
 * Whether the calling module is the process entry point, e.g. when run through
 * `tsx scripts/crawlers/weibo.ts` (`pnpm crawl:weibo`).
 *
 * `import.meta.url` alone is not enough when the crawler is bundled into
 * `dist/server.js` via `src/server/schedule/index.ts`. The entry script name is
 * therefore checked as well, which is also symlink safe.
 */
export function isDirectExecution(moduleUrl: string | undefined): boolean {
  const entry = process.argv[1]
  if (!entry) return false

  if (typeof moduleUrl === 'string' && moduleUrl) {
    let modulePath: string
    try {
      modulePath = new URL(moduleUrl).pathname
    } catch {
      // Bundler-provided value may not be a URL; fall back to the raw string.
      modulePath = moduleUrl
    }
    if (path.basename(modulePath) === path.basename(entry)) return true
  }

  try {
    return moduleUrl === pathToFileURL(entry).href
  } catch {
    return false
  }
}
