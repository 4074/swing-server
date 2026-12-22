import { Hono } from 'hono'
import { logger } from 'hono/logger'
import { createPagesApp } from '@/pages'

export type RequestLogFn = (message: string, ...rest: string[]) => void

export interface CreateAppOptions {
  /**
   * Enable HTTP request logging via Hono's `logger()` middleware.
   * Defaults to `true`; pass a custom print function to capture logs or `false` to disable.
   */
  requestLog?: boolean | RequestLogFn
}

/**
 * Root Hono application for @swing/home (public landing & static pages).
 */
export function createApp(options: CreateAppOptions = {}): Hono {
  const app = new Hono()

  const { requestLog = true } = options
  if (requestLog) {
    app.use('*', typeof requestLog === 'function' ? logger(requestLog) : logger())
  }

  app.get('/health', (c) => c.json({ ok: true }))
  app.route('/', createPagesApp())

  app.notFound((c) => c.text('Not Found', 404))

  return app
}

export const app = createApp()
export default app
