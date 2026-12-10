import { Hono } from 'hono'
import { createPagesApp } from '@/pages'
import { createApiApp } from '@/server/api/app'
import { textResponse } from '@/server/api/response'

/**
 * Root Hono application for swing-server.
 *
 * Kept pure (no network listen side-effects) so it can be mounted by
 * `@hono/node-server` in `server.ts` and exercised directly in tests via
 * `app.request(...)`.
 */
export function createApp(): Hono {
  const app = new Hono()

  app.route('/', createPagesApp())
  app.route('/api', createApiApp())

  app.notFound(() => textResponse('Not Found', 404))

  return app
}

export const app = createApp()
export default app
