'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { Eye, Heart, MessageCircle } from 'lucide-react'
import {
  formatDateTime,
  type CommentDTO,
  type PaginatedResult,
  type PostDTO,
} from '@swing/shared'
import {
  toggleCommentReplyStatusAction,
  toggleCommentStatusAction,
  togglePostStatusAction,
} from '@/actions/posts'
import { Pagination } from '@/components/common/pagination'
import { Alert } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

interface Props {
  activeTab: 'posts' | 'comments'
  postsResult: PaginatedResult<PostDTO>
  commentsResult: PaginatedResult<CommentDTO>
  filters: {
    search: string
    status: string
    from: string
  }
}

export function PostsClient({ activeTab, postsResult, commentsResult, filters }: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [searchInput, setSearchInput] = useState(filters.search)
  const [feedback, setFeedback] = useState<{ type: 'success' | 'destructive'; text: string } | null>(
    null
  )

  const navigate = (next: Record<string, string | number | undefined>) => {
    const sp = new URLSearchParams()
    const merged: Record<string, string | number | undefined> = {
      tab: activeTab,
      search: filters.search,
      status: filters.status,
      from: filters.from,
      ...next,
    }
    for (const [k, v] of Object.entries(merged)) {
      if (v !== undefined && v !== '' && v !== 'all') {
        sp.set(k, String(v))
      }
    }
    router.push(`/posts?${sp.toString()}`)
  }

  const handleTogglePost = (post: PostDTO, checked: boolean) => {
    startTransition(async () => {
      const res = await togglePostStatusAction(post.id, checked ? 1 : 0)
      setFeedback({ type: res.ok ? 'success' : 'destructive', text: res.message ?? '' })
      if (res.ok) router.refresh()
    })
  }

  const handleToggleComment = (comment: CommentDTO, checked: boolean) => {
    startTransition(async () => {
      const res = await toggleCommentStatusAction(comment.id, checked ? 1 : 0)
      setFeedback({ type: res.ok ? 'success' : 'destructive', text: res.message ?? '' })
      if (res.ok) router.refresh()
    })
  }

  const handleToggleReply = (commentId: number, replyIndex: number, nextStatus: number) => {
    startTransition(async () => {
      const res = await toggleCommentReplyStatusAction(commentId, replyIndex, nextStatus)
      setFeedback({ type: res.ok ? 'success' : 'destructive', text: res.message ?? '' })
      if (res.ok) router.refresh()
    })
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">社区内容审核</h1>
        <p className="text-sm text-muted-foreground mt-1">
          管理用户动态（Post）与评论回复（Comment），支持快速隐藏或恢复展示
        </p>
      </div>

      {feedback ? <Alert variant={feedback.type}>{feedback.text}</Alert> : null}

      <Tabs
        value={activeTab}
        onValueChange={(val) => {
          setSearchInput('')
          navigate({ tab: val, page: 1, search: '', status: '', from: '' })
        }}
      >
        <TabsList>
          <TabsTrigger value="posts">社区动态 ({postsResult.total})</TabsTrigger>
          <TabsTrigger value="comments">评论与回复 ({commentsResult.total})</TabsTrigger>
        </TabsList>

        {/* Tab 1: Posts */}
        <TabsContent value="posts" className="space-y-4">
          <Card>
            <CardContent className="pt-6 space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <form
                  className="flex items-center gap-2 flex-1 min-w-[220px]"
                  onSubmit={(e) => {
                    e.preventDefault()
                    navigate({ tab: 'posts', search: searchInput, page: 1 })
                  }}
                >
                  <Input
                    placeholder="搜索动态内容、动态 ID 或作者 UID..."
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    className="max-w-xs"
                  />
                  <Button type="submit" variant="secondary" size="sm">
                    搜索
                  </Button>
                </form>

                <Select
                  value={filters.from || 'all'}
                  onValueChange={(v) => navigate({ tab: 'posts', from: v, page: 1 })}
                >
                  <SelectTrigger className="w-32">
                    <SelectValue placeholder="来源" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">全部来源</SelectItem>
                    <SelectItem value="user">普通用户</SelectItem>
                    <SelectItem value="publisher">发布者</SelectItem>
                  </SelectContent>
                </Select>

                <Select
                  value={filters.status || 'all'}
                  onValueChange={(v) => navigate({ tab: 'posts', status: v, page: 1 })}
                >
                  <SelectTrigger className="w-28">
                    <SelectValue placeholder="状态" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">全部状态</SelectItem>
                    <SelectItem value="1">正常</SelectItem>
                    <SelectItem value="0">已隐藏</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>ID</TableHead>
                    <TableHead>作者</TableHead>
                    <TableHead>动态内容与配图</TableHead>
                    <TableHead>互动数据</TableHead>
                    <TableHead>发布时间</TableHead>
                    <TableHead className="text-right">展示状态</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {postsResult.items.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                        暂无动态记录
                      </TableCell>
                    </TableRow>
                  ) : (
                    postsResult.items.map((post) => (
                      <TableRow key={post.id}>
                        <TableCell className="font-mono text-xs">#{post.id}</TableCell>
                        <TableCell className="whitespace-nowrap">
                          <div className="font-medium text-sm">
                            {post.author?.username ?? `UID #${post.uid}`}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {post.from === 'publisher' ? '发布者' : '用户'} · #{post.uid}
                          </div>
                        </TableCell>
                        <TableCell className="max-w-md space-y-2">
                          <p className="text-sm whitespace-pre-wrap line-clamp-3">
                            {post.content || '（无文字内容）'}
                          </p>
                          {post.images.length > 0 ? (
                            <div className="flex flex-wrap gap-1.5">
                              {post.images.slice(0, 4).map((url, idx) => (
                                <a key={idx} href={url} target="_blank" rel="noreferrer">
                                  <img
                                    src={post.thumbnails[idx] || url}
                                    alt={`附图 ${idx + 1}`}
                                    className="h-12 w-12 rounded object-cover border"
                                  />
                                </a>
                              ))}
                              {post.images.length > 4 ? (
                                <span className="self-center text-xs text-muted-foreground">
                                  +{post.images.length - 4}
                                </span>
                              ) : null}
                            </div>
                          ) : null}
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                          <div className="flex items-center gap-3">
                            <span className="inline-flex items-center gap-1">
                              <Heart className="size-3.5" /> {post.likesCount}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <MessageCircle className="size-3.5" /> {post.commentsCount}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Eye className="size-3.5" /> {post.viewCount}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                          {formatDateTime(post.date || post.createAt)}
                        </TableCell>
                        <TableCell className="text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <Badge variant={post.status === 1 ? 'success' : 'destructive'}>
                              {post.status === 1 ? '正常' : '隐藏'}
                            </Badge>
                            <Switch
                              checked={post.status === 1}
                              disabled={isPending}
                              onCheckedChange={(checked) => handleTogglePost(post, checked)}
                            />
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>

              <Pagination
                page={postsResult.page}
                totalPages={postsResult.totalPages}
                total={postsResult.total}
                buildHref={(p) => {
                  const sp = new URLSearchParams({ tab: 'posts', page: String(p) })
                  if (filters.search) sp.set('search', filters.search)
                  if (filters.status) sp.set('status', filters.status)
                  if (filters.from) sp.set('from', filters.from)
                  return `/posts?${sp.toString()}`
                }}
              />
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 2: Comments */}
        <TabsContent value="comments" className="space-y-4">
          <Card>
            <CardContent className="pt-6 space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <form
                  className="flex items-center gap-2 flex-1 min-w-[220px]"
                  onSubmit={(e) => {
                    e.preventDefault()
                    navigate({ tab: 'comments', search: searchInput, page: 1 })
                  }}
                >
                  <Input
                    placeholder="搜索评论内容或关联动态 ID..."
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    className="max-w-xs"
                  />
                  <Button type="submit" variant="secondary" size="sm">
                    搜索
                  </Button>
                </form>

                <Select
                  value={filters.status || 'all'}
                  onValueChange={(v) => navigate({ tab: 'comments', status: v, page: 1 })}
                >
                  <SelectTrigger className="w-28">
                    <SelectValue placeholder="状态" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">全部状态</SelectItem>
                    <SelectItem value="1">正常</SelectItem>
                    <SelectItem value="0">已隐藏</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>ID</TableHead>
                    <TableHead>评论者</TableHead>
                    <TableHead>评论内容与楼中楼回复</TableHead>
                    <TableHead>关联对象</TableHead>
                    <TableHead>时间</TableHead>
                    <TableHead className="text-right">展示状态</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {commentsResult.items.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                        暂无评论记录
                      </TableCell>
                    </TableRow>
                  ) : (
                    commentsResult.items.map((comment) => (
                      <TableRow key={comment.id}>
                        <TableCell className="font-mono text-xs">#{comment.id}</TableCell>
                        <TableCell className="whitespace-nowrap">
                          <div className="font-medium text-sm">
                            {comment.author?.username ?? `UID #${comment.uid}`}
                          </div>
                          <div className="text-xs text-muted-foreground">UID #{comment.uid}</div>
                        </TableCell>
                        <TableCell className="max-w-lg space-y-2">
                          <p className="text-sm whitespace-pre-wrap">{comment.content}</p>
                          {comment.replies.length > 0 ? (
                            <div className="space-y-1.5 border-l-2 pl-3">
                              {comment.replies.map((r) => (
                                <div
                                  key={r.index}
                                  className="flex items-center justify-between gap-2 text-xs"
                                >
                                  <span
                                    className={
                                      r.status === 1
                                        ? 'text-muted-foreground'
                                        : 'line-through text-muted-foreground/60'
                                    }
                                  >
                                    <strong className="font-medium text-foreground">
                                      {r.authorName ?? `UID #${r.uid}`}
                                    </strong>
                                    ：{r.content}
                                  </span>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="h-6 px-2 text-[11px]"
                                    disabled={isPending}
                                    onClick={() =>
                                      handleToggleReply(comment.id, r.index, r.status === 1 ? 0 : 1)
                                    }
                                  >
                                    {r.status === 1 ? '隐藏' : '恢复'}
                                  </Button>
                                </div>
                              ))}
                            </div>
                          ) : null}
                        </TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground">
                          {comment.type} #{comment.rid}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                          {formatDateTime(comment.time || comment.createAt)}
                        </TableCell>
                        <TableCell className="text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <Badge variant={comment.status === 1 ? 'success' : 'destructive'}>
                              {comment.status === 1 ? '正常' : '隐藏'}
                            </Badge>
                            <Switch
                              checked={comment.status === 1}
                              disabled={isPending}
                              onCheckedChange={(checked) => handleToggleComment(comment, checked)}
                            />
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>

              <Pagination
                page={commentsResult.page}
                totalPages={commentsResult.totalPages}
                total={commentsResult.total}
                buildHref={(p) => {
                  const sp = new URLSearchParams({ tab: 'comments', page: String(p) })
                  if (filters.search) sp.set('search', filters.search)
                  if (filters.status) sp.set('status', filters.status)
                  return `/posts?${sp.toString()}`
                }}
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
