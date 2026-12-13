import { AdminService, config } from '@/lib/server-core'
import { HomeCardsClient } from './home-cards-client'

export const dynamic = 'force-dynamic'

export default async function HomeCardsPage({
  searchParams,
}: {
  searchParams: Promise<{
    tab?: string
    page?: string
    mode?: string
    type?: string
    status?: string
    search?: string
  }>
}) {
  const params = await searchParams
  const tab = params.tab === 'cards' ? 'cards' : 'pre'
  const page = Math.max(1, Number(params.page) || 1)
  const status =
    params.status === '0' || params.status === '1' ? Number(params.status) : undefined

  const [preResult, cardsResult] = await Promise.all([
    AdminService.listHomeKrPres({
      page: tab === 'pre' ? page : 1,
      pageSize: 15,
      mode: params.mode,
      status: tab === 'pre' ? status : undefined,
      search: tab === 'pre' ? params.search : undefined,
    }),
    AdminService.listHomeCards({
      page: tab === 'cards' ? page : 1,
      pageSize: 15,
      type: params.type,
      status: tab === 'cards' ? status : undefined,
    }),
  ])

  return (
    <HomeCardsClient
      activeTab={tab}
      preResult={preResult}
      cardsResult={cardsResult}
      cosEnabled={config.cos.enabled}
      filters={{
        mode: params.mode ?? '',
        type: params.type ?? '',
        status: params.status ?? '',
        search: params.search ?? '',
      }}
    />
  )
}
