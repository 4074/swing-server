import { AdminService } from '@/lib/server-core'
import { ModifiesClient } from './modifies-client'

export const dynamic = 'force-dynamic'

export default async function PoetryModifiesPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; status?: string; search?: string }>
}) {
  const params = await searchParams
  const page = Math.max(1, Number(params.page) || 1)
  const status = params.status || 'all'
  const search = params.search || ''

  const result = await AdminService.listPoetryModifies({
    page,
    pageSize: 15,
    status,
    search,
  })

  return <ModifiesClient result={result} filters={{ status, search }} />
}
