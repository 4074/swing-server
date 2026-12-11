import { Hono } from 'hono'
import { logger } from 'hono/logger'
import { createPagesApp } from '@/pages'
import { createApiApp } from '@/server/api/app'
import { textResponse } from '@/server/api/response'

export type RequestLogFn = (message: string, ...rest: string[]) => void

export interface CreateAppOptions {
  /**
   * Enable HTTP request logging via Hono's `logger()` middleware.
   * Defaults to `true`; pass a custom print function to capture logs or `false` to disable.
   */
  requestLog?: boolean | RequestLogFn
}

/**
 * Root Hono application for swing-server.
 *
 * Kept pure (no network listen side-effects) so it can be mounted by
 * `@hono/node-server` in `server.ts` and exercised directly in tests via
 * `app.request(...)`.
 */
export function createApp(options: CreateAppOptions = {}): Hono {
  const app = new Hono()

  const { requestLog = true } = options
  if (requestLog) {
    app.use('*', typeof requestLog === 'function' ? logger(requestLog) : logger())
  }

  app.route('/', createPagesApp())
  app.route('/api', createApiApp())

  app.notFound(() => textResponse('Not Found', 404))

  return app
}

export const app = createApp()
export default app
