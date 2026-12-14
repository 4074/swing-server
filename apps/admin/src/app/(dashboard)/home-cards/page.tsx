import type { HomeCardVisibility } from '@swing/core/services/admin'
import { AdminService, config } from '@/lib/server-core'
import { HomeCardsClient } from './home-cards-client'

export const dynamic = 'force-dynamic'

const VALID_VISIBILITIES = new Set<HomeCardVisibility>(['all', 'live', 'scheduled', 'offline'])

export default async function HomeCardsPage({
  searchParams,
}: {
  searchParams: Promise<{
    page?: string
    type?: string
    visibility?: string
    search?: string
  }>
}) {
  const params = await searchParams
  const page = Math.max(1, Number(params.page) || 1)
  const visibility: HomeCardVisibility = VALID_VISIBILITIES.has(
    params.visibility as HomeCardVisibility
  )
    ? (params.visibility as HomeCardVisibility)
    : 'all'

  const cardsResult = await AdminService.listHomeCards({
    page,
    pageSize: 15,
    type: params.type,
    visibility,
    search: params.search,
  })

  return (
    <HomeCardsClient
      cardsResult={cardsResult}
      cosEnabled={config.cos.enabled}
      nowMs={Date.now()}
      filters={{
        type: params.type ?? '',
        visibility,
        search: params.search ?? '',
      }}
    />
  )
}
