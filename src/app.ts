import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { logger } from 'hono/logger'
import { createPagesApp } from '@/pages'
import { createApiApp } from '@/server/api/app'
import { jsonResponse, methodNotAllowed, textResponse } from '@/server/api/response'
import { config } from '@/server/config'

export type RequestLogFn = (message: string, ...rest: string[]) => void

export interface CreateAppOptions {
  /**
   * Enable HTTP request logging via Hono's `logger()` middleware.
   * Defaults to `true`; pass a custom print function to capture logs or `false` to disable.
   */
  requestLog?: boolean | RequestLogFn
}

/**
 * Standard Apple App Site Association payload for Universal Links
 * (used by WeChat, Weibo, QQ SDKs and poetry deep links).
 */
export function buildAppleAppSiteAssociation() {
  const appID = `${config.social.apple.teamId}.${config.social.apple.bundleId}`
  const qqPath = `/qq_conn/${config.social.qq.id}/*`
  return {
    applinks: {
      apps: [],
      details: [
        {
          appID,
          paths: ['/poetry/*', '/ul/*', qqPath],
        },
      ],
    },
  }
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
  app.use('*', cors())

  const handleAasa = (method: string): Response => {
    if (method.toUpperCase() !== 'GET') return methodNotAllowed(['GET'])
    return jsonResponse(buildAppleAppSiteAssociation())
  }
  app.all('/.well-known/apple-app-site-association', (c) => handleAasa(c.req.method))
  app.all('/apple-app-site-association', (c) => handleAasa(c.req.method))

  app.route('/', createPagesApp())
  app.route('/api', createApiApp())

  app.notFound(() => textResponse('Not Found', 404))

  return app
}

export const app = createApp()
export default app
