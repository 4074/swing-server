import { Hono } from 'hono'
import {
  APPLE_APP_SITE_ASSOCIATION,
  errorResponse,
  executeRoute,
} from './dispatch'
import { jsonResponse, methodNotAllowed, notFound } from './response'
import { routes } from './routes'

/**
 * Hono sub-application serving every `/api/**` endpoint.
 *
 * Each domain route from `routes/index.ts` is registered natively on the Hono
 * router so unknown paths (404) and disallowed methods (405) are rejected
 * before body parsing or database access occurs.
 */
export function createApiApp(): Hono {
  const api = new Hono()

  // The original Koa router set this header on every `/api` response.
  api.use('*', async (c, next) => {
    await next()
    if (!c.res.headers.has('Cache-Control')) {
      c.res.headers.set('Cache-Control', 'max-age=36000')
    }
  })

  // Apple app-site-association (served for /api/apple and /api/apple/* without DB).
  const handleApple = (method: string): Response => {
    if (method.toUpperCase() !== 'GET') return methodNotAllowed(['GET'])
    return jsonResponse(APPLE_APP_SITE_ASSOCIATION)
  }
  api.all('/apple', (c) => handleApple(c.req.method))
  api.all('/apple/*', (c) => handleApple(c.req.method))

  // Register every domain route natively on Hono.
  for (const [routePath, methods] of Object.entries(routes)) {
    const allowed = Object.keys(methods) as Array<'GET' | 'POST'>

    if (methods.GET) {
      const handler = methods.GET
      api.get(`/${routePath}`, (c) => executeRoute(c.req.raw, routePath, handler))
    }

    if (methods.POST) {
      const handler = methods.POST
      api.post(`/${routePath}`, (c) => executeRoute(c.req.raw, routePath, handler))
    }

    api.all(`/${routePath}`, () => methodNotAllowed(allowed))
  }

  api.all('*', () => notFound())
  api.notFound(() => notFound())
  api.onError((error) => errorResponse(error))

  return api
}
