import { dispatchApi } from '@/server/api/dispatch'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

interface RouteContext {
  params: Promise<{ path?: string[] }>
}

async function handleApiRequest(request: Request, context: RouteContext): Promise<Response> {
  const { path = [] } = await context.params
  const response = await dispatchApi(request, path)

  // The original Koa router set this header on every `/api` response.
  if (!response.headers.has('Cache-Control')) {
    response.headers.set('Cache-Control', 'max-age=36000')
  }

  return response
}

export { handleApiRequest as GET, handleApiRequest as POST }
