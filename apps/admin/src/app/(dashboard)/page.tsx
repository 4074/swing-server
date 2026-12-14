import Link from 'next/link'
import {
  ArrowRight,
  BookMarked,
  FileEdit,
  MessageSquareText,
  Sparkles,
  Users,
} from 'lucide-react'
import { formatDateTime, HOME_CARD_TYPE_LABELS } from '@swing/shared'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { AdminService } from '@/lib/server-core'

export const dynamic = 'force-dynamic'

export default async function DashboardPage() {
  const overview = await AdminService.getDashboardOverview()
  const { stats, pendingModifies, recentPosts, scheduledCards, recentCards } = overview

  const statCards = [
    {
      label: '待处理诗词勘误',
      value: stats.pendingModifies,
      sub: '点击前往审核',
      href: '/poetry-modifies?status=待处理',
      icon: FileEdit,
      highlight: stats.pendingModifies > 0,
    },
    {
      label: '定时待发布 / 在线卡片',
      value: `${stats.scheduledHomeCards} / ${stats.onlineHomeCards}`,
      sub: '管理首页卡片与排期',
      href: '/home-cards',
      icon: Sparkles,
      highlight: false,
    },
    {
      label: '社区动态（已发布 / 总计）',
      value: `${stats.publishedPosts} / ${stats.totalPosts}`,
      sub: '审核动态与评论',
      href: '/posts',
      icon: MessageSquareText,
      highlight: false,
    },
    {
      label: '注册用户（管理员）',
      value: `${stats.totalUsers} (${stats.adminUsers})`,
      sub: '检索与权限管理',
      href: '/users',
      icon: Users,
      highlight: false,
    },
    {
      label: '诗词库总量',
      value: stats.totalPoetry.toLocaleString(),
      sub: '浏览与编辑诗词',
      href: '/poetry',
      icon: BookMarked,
      highlight: false,
    },
  ]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">数据概览</h1>
        <p className="text-sm text-muted-foreground mt-1">
          诗芸内容运营与社区治理核心状态一览
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {statCards.map((item) => {
          const Icon = item.icon
          return (
            <Link key={item.label} href={item.href} className="group">
              <Card className="h-full transition-colors group-hover:border-primary/40">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-xs font-medium text-muted-foreground">
                    {item.label}
                  </CardTitle>
                  <Icon
                    className={
                      item.highlight
                        ? 'size-4 text-amber-600'
                        : 'size-4 text-muted-foreground'
                    }
                  />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold tracking-tight">{item.value}</div>
                  <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                    <span>{item.sub}</span>
                    <ArrowRight className="size-3 opacity-0 transition-opacity group-hover:opacity-100" />
                  </p>
                </CardContent>
              </Card>
            </Link>
          )
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Pending Poetry Modifies */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base">待处理诗词勘误</CardTitle>
              <CardDescription>最近提交的诗词纠错反馈</CardDescription>
            </div>
            <Button variant="outline" size="sm" asChild>
              <Link href="/poetry-modifies">查看全部</Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {pendingModifies.length === 0 ? (
              <p className="text-sm text-muted-foreground py-6 text-center">
                暂无待处理勘误，一切清晰有序
              </p>
            ) : (
              pendingModifies.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-3 rounded-lg border p-3 text-sm"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <Badge variant="warning">{item.status}</Badge>
                      <span className="font-medium truncate">
                        {item.poetry
                          ? `${item.poetry.title} · ${item.poetry.author}`
                          : `PID: ${item.pid}`}
                      </span>
                    </div>
                    <p className="text-muted-foreground line-clamp-2">{item.content}</p>
                    <p className="text-xs text-muted-foreground">
                      提交人：{item.submitter?.username ?? `UID #${item.uid}`} ·{' '}
                      {formatDateTime(item.createAt ?? item.date)}
                    </p>
                  </div>
                  <Button variant="ghost" size="sm" asChild>
                    <Link href="/poetry-modifies">审核</Link>
                  </Button>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Scheduled Home Cards */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base">定时待发布卡片</CardTitle>
              <CardDescription>未来时间到点自动生效的首页卡片</CardDescription>
            </div>
            <Button variant="outline" size="sm" asChild>
              <Link href="/home-cards?visibility=scheduled">管理排期</Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {scheduledCards.length === 0 ? (
              <p className="text-sm text-muted-foreground py-6 text-center">暂无定时待发布卡片</p>
            ) : (
              scheduledCards.map((card) => (
                <div
                  key={card._id}
                  className="flex items-start justify-between gap-3 rounded-lg border p-3 text-sm"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <Badge variant="warning">
                        {String(card.data?.mode ?? HOME_CARD_TYPE_LABELS[card.type] ?? card.type)}
                      </Badge>
                      <span className="font-mono text-xs text-muted-foreground">
                        {formatDateTime(card.publishAtMs)}
                      </span>
                      <span className="font-medium truncate">
                        {String(card.data?.poetryTitle || card.data?.title || '首页卡片')}
                        {card.data?.author ? ` · ${String(card.data.author)}` : ''}
                      </span>
                    </div>
                    {Array.isArray(card.data?.content) ? (
                      <p className="text-muted-foreground line-clamp-1 font-serif">
                        {(card.data.content as string[]).join(' / ')}
                      </p>
                    ) : null}
                  </div>
                  <Badge variant="outline">待发布</Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Recent Community Posts */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base">最新社区动态</CardTitle>
              <CardDescription>用户与发布者最新动态</CardDescription>
            </div>
            <Button variant="outline" size="sm" asChild>
              <Link href="/posts">进入审核</Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {recentPosts.length === 0 ? (
              <p className="text-sm text-muted-foreground py-6 text-center">暂无社区动态</p>
            ) : (
              recentPosts.map((post) => (
                <div
                  key={post.id}
                  className="flex items-start justify-between gap-3 rounded-lg border p-3 text-sm"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">
                        {post.author?.username ?? `UID #${post.uid}`}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        #{post.id} · {formatDateTime(post.date || post.createAt)}
                      </span>
                    </div>
                    <p className="text-muted-foreground line-clamp-2">
                      {post.content || '（无文字内容）'}
                    </p>
                  </div>
                  <Badge variant={post.status === 1 ? 'success' : 'destructive'}>
                    {post.status === 1 ? '正常' : '已隐藏'}
                  </Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Recent Home Cards */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base">最近已发布首页卡片</CardTitle>
              <CardDescription>App 首页当前下发卡片记录</CardDescription>
            </div>
            <Button variant="outline" size="sm" asChild>
              <Link href="/home-cards">查看全部</Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {recentCards.length === 0 ? (
              <p className="text-sm text-muted-foreground py-6 text-center">暂无首页卡片</p>
            ) : (
              recentCards.map((card) => (
                <div
                  key={card._id}
                  className="flex items-center justify-between gap-3 rounded-lg border p-3 text-sm"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">
                        {HOME_CARD_TYPE_LABELS[card.type] ?? card.type}
                      </Badge>
                      <span className="font-medium truncate">
                        {String(card.data?.title ?? '首页卡片')}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground truncate">
                      {String(card.data?.description ?? '') || formatDateTime(card.publishAtMs)}
                    </p>
                  </div>
                  <Badge variant={card.status === 1 ? 'success' : 'secondary'}>
                    {card.status === 1 ? '在线' : '已下线'}
                  </Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
