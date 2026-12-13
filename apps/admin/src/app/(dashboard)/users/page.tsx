import { requireAdmin } from '@/lib/auth'
import { AdminService } from '@/lib/server-core'
import { UsersClient } from './users-client'

export const dynamic = 'force-dynamic'

export default async function UsersPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; search?: string; role?: string; status?: string }>
}) {
  const [admin, params] = await Promise.all([requireAdmin(), searchParams])
  const page = Math.max(1, Number(params.page) || 1)
  const role = params.role === '0' || params.role === '1' ? Number(params.role) : undefined
  const status =
    params.status === '0' || params.status === '1' ? Number(params.status) : undefined

  const result = await AdminService.listUsers({
    page,
    pageSize: 15,
    search: params.search,
    role,
    status,
  })

  return (
    <UsersClient
      currentAdminId={admin.id}
      result={result}
      filters={{
        search: params.search ?? '',
        role: params.role ?? '',
        status: params.status ?? '',
      }}
    />
  )
}
