import { AdminService } from '@/lib/server-core'
import { PostsClient } from './posts-client'

export const dynamic = 'force-dynamic'

export default async function PostsModerationPage({
  searchParams,
}: {
  searchParams: Promise<{
    tab?: string
    page?: string
    search?: string
    status?: string
    from?: string
  }>
}) {
  const params = await searchParams
  const tab = params.tab === 'comments' ? 'comments' : 'posts'
  const page = Math.max(1, Number(params.page) || 1)
  const status =
    params.status === '0' || params.status === '1' ? Number(params.status) : undefined

  const [postsResult, commentsResult] = await Promise.all([
    AdminService.listPosts({
      page: tab === 'posts' ? page : 1,
      pageSize: 15,
      search: tab === 'posts' ? params.search : undefined,
      status: tab === 'posts' ? status : undefined,
      from: tab === 'posts' ? params.from : undefined,
    }),
    AdminService.listComments({
      page: tab === 'comments' ? page : 1,
      pageSize: 15,
      search: tab === 'comments' ? params.search : undefined,
      status: tab === 'comments' ? status : undefined,
    }),
  ])

  return (
    <PostsClient
      activeTab={tab}
      postsResult={postsResult}
      commentsResult={commentsResult}
      filters={{
        search: params.search ?? '',
        status: params.status ?? '',
        from: params.from ?? '',
      }}
    />
  )
}
