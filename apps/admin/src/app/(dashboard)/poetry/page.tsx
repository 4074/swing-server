import { AdminService } from '@/lib/server-core'
import { PoetryClient } from './poetry-client'

export const dynamic = 'force-dynamic'

export default async function PoetryLibraryPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; search?: string; dynasty?: string; status?: string }>
}) {
  const params = await searchParams
  const page = Math.max(1, Number(params.page) || 1)
  const status =
    params.status === '0' || params.status === '1' ? Number(params.status) : undefined

  const result = await AdminService.listPoetries({
    page,
    pageSize: 15,
    search: params.search,
    dynasty: params.dynasty,
    status,
  })

  return (
    <PoetryClient
      result={result}
      filters={{
        search: params.search ?? '',
        dynasty: params.dynasty ?? '',
        status: params.status ?? '',
      }}
    />
  )
}
