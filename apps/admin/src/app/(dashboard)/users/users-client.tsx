'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { Loader2, Shield, UserCog } from 'lucide-react'
import {
  formatDateTime,
  USER_ROLE,
  USER_ROLE_LABELS,
  USER_STATUS,
  USER_STATUS_LABELS,
  type PaginatedResult,
  type UserActivitySummaryDTO,
  type UserAdminDTO,
} from '@swing/shared'
import { fetchUserDetailAction, updateUserAction } from '@/actions/users'
import { Pagination } from '@/components/common/pagination'
import { Alert } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'

interface Props {
  currentAdminId: number
  result: PaginatedResult<UserAdminDTO>
  filters: { search: string; role: string; status: string }
}

export function UsersClient({ currentAdminId, result, filters }: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [searchInput, setSearchInput] = useState(filters.search)
  const [feedback, setFeedback] = useState<{ type: 'success' | 'destructive'; text: string } | null>(
    null
  )

  const [selected, setSelected] = useState<UserAdminDTO | null>(null)
  const [activity, setActivity] = useState<UserActivitySummaryDTO | null>(null)
  const [loadingActivity, setLoadingActivity] = useState(false)

  const [role, setRole] = useState<number>(USER_ROLE.USER)
  const [status, setStatus] = useState<number>(USER_STATUS.ACTIVE)
  const [level, setLevel] = useState<number>(1)
  const [signature, setSignature] = useState('')

  const navigate = (next: Record<string, string | number | undefined>) => {
    const sp = new URLSearchParams()
    const merged = {
      search: filters.search,
      role: filters.role,
      status: filters.status,
      ...next,
    }
    for (const [k, v] of Object.entries(merged)) {
      if (v !== undefined && v !== '' && v !== 'all') {
        sp.set(k, String(v))
      }
    }
    router.push(`/users?${sp.toString()}`)
  }

  const openManage = (user: UserAdminDTO) => {
    setSelected(user)
    setRole(user.role)
    setStatus(user.status)
    setLevel(user.level)
    setSignature(user.signature)
    setActivity(null)
    setLoadingActivity(true)

    void fetchUserDetailAction(user.id)
      .then((res) => {
        if (res.ok && res.data) {
          setActivity(res.data.activity)
        }
      })
      .finally(() => setLoadingActivity(false))
  }

  const handleSaveUser = () => {
    if (!selected) return
    startTransition(async () => {
      setFeedback(null)
      const res = await updateUserAction({
        uid: selected.id,
        role,
        status,
        level,
        signature,
      })

      if (res.ok) {
        setSelected(null)
        setFeedback({ type: 'success', text: res.message ?? '已保存' })
        router.refresh()
      } else {
        setFeedback({ type: 'destructive', text: res.message ?? '保存失败' })
      }
    })
  }

  const isSelf = selected?.id === currentAdminId

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">用户管理</h1>
        <p className="text-sm text-muted-foreground mt-1">
          检索注册用户，管理账号封禁状态、等级与管理员权限
        </p>
      </div>

      {feedback ? <Alert variant={feedback.type}>{feedback.text}</Alert> : null}

      <Card>
        <CardContent className="pt-6 space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <form
              className="flex items-center gap-2 flex-1 min-w-[220px]"
              onSubmit={(e) => {
                e.preventDefault()
                navigate({ search: searchInput, page: 1 })
              }}
            >
              <Input
                placeholder="搜索用户名、邮箱、手机号或 UID..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="max-w-xs"
              />
              <Button type="submit" variant="secondary" size="sm">
                搜索
              </Button>
            </form>

            <Select
              value={filters.role || 'all'}
              onValueChange={(v) => navigate({ role: v, page: 1 })}
            >
              <SelectTrigger className="w-32">
                <SelectValue placeholder="角色" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">全部角色</SelectItem>
                <SelectItem value="0">普通用户</SelectItem>
                <SelectItem value="1">管理员</SelectItem>
              </SelectContent>
            </Select>

            <Select
              value={filters.status || 'all'}
              onValueChange={(v) => navigate({ status: v, page: 1 })}
            >
              <SelectTrigger className="w-28">
                <SelectValue placeholder="状态" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">全部状态</SelectItem>
                <SelectItem value="0">正常</SelectItem>
                <SelectItem value="1">已禁用</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>UID</TableHead>
                <TableHead>用户</TableHead>
                <TableHead>联系方式 / 来源</TableHead>
                <TableHead>角色</TableHead>
                <TableHead>状态</TableHead>
                <TableHead>最近登录</TableHead>
                <TableHead className="text-right">操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {result.items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                    暂无匹配用户
                  </TableCell>
                </TableRow>
              ) : (
                result.items.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell className="font-mono text-xs">#{user.id}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="size-8 rounded-full bg-secondary overflow-hidden shrink-0 flex items-center justify-center text-xs font-medium">
                          {user.avatar ? (
                            <img
                              src={user.avatar}
                              alt={user.username}
                              className="size-full object-cover"
                            />
                          ) : (
                            user.username.slice(0, 1)
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="font-medium text-sm flex items-center gap-1.5">
                            <span className="truncate">{user.username}</span>
                            {user.id === currentAdminId ? (
                              <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                                当前
                              </Badge>
                            ) : null}
                          </div>
                          <div className="text-xs text-muted-foreground truncate max-w-[200px]">
                            Lv.{user.level} · {user.signature || '无签名'}
                          </div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      <div>{user.email || '—'}</div>
                      <div>
                        {user.mobile ? String(user.mobile) : ''}
                        {user.from ? ` (${user.from})` : ''}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={user.role === USER_ROLE.ADMIN ? 'default' : 'secondary'}>
                        {user.role === USER_ROLE.ADMIN ? (
                          <Shield className="size-3 mr-1" />
                        ) : null}
                        {USER_ROLE_LABELS[user.role] ?? `Role ${user.role}`}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={user.status === USER_STATUS.ACTIVE ? 'success' : 'destructive'}
                      >
                        {USER_STATUS_LABELS[user.status] ?? `Status ${user.status}`}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                      {formatDateTime(user.last_login_at)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button variant="outline" size="sm" onClick={() => openManage(user)}>
                        <UserCog className="size-3.5" />
                        管理
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>

          <Pagination
            page={result.page}
            totalPages={result.totalPages}
            total={result.total}
            buildHref={(p) => {
              const sp = new URLSearchParams({ page: String(p) })
              if (filters.search) sp.set('search', filters.search)
              if (filters.role) sp.set('role', filters.role)
              if (filters.status) sp.set('status', filters.status)
              return `/users?${sp.toString()}`
            }}
          />
        </CardContent>
      </Card>

      <Dialog open={Boolean(selected)} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent>
          {selected ? (
            <>
              <DialogHeader>
                <DialogTitle>
                  管理用户：{selected.username} (#{selected.id})
                </DialogTitle>
                <DialogDescription>
                  注册时间：{formatDateTime(selected.create_at)} · 最近登录：
                  {formatDateTime(selected.last_login_at)}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4 py-2">
                <div className="grid grid-cols-4 gap-2">
                  {[
                    { label: '动态', value: activity?.postsCount },
                    { label: '评论', value: activity?.commentsCount },
                    { label: '诗单', value: activity?.favoritesCount },
                    { label: '阅读记录', value: activity?.readHistoryCount },
                  ].map((metric) => (
                    <div key={metric.label} className="rounded-lg border bg-muted/40 p-3 text-center">
                      <div className="text-lg font-semibold">
                        {loadingActivity ? '…' : (metric.value ?? 0)}
                      </div>
                      <div className="text-xs text-muted-foreground">{metric.label}</div>
                    </div>
                  ))}
                </div>

                <Separator />

                {isSelf ? (
                  <Alert>当前正在编辑你自己的管理员账号，系统已禁止自我降权或自我禁用。</Alert>
                ) : null}

                <div className="grid grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <Label>角色权限</Label>
                    <Select
                      value={String(role)}
                      disabled={isSelf}
                      onValueChange={(v) => setRole(Number(v))}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="0">普通用户</SelectItem>
                        <SelectItem value="1">管理员</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label>账号状态</Label>
                    <Select
                      value={String(status)}
                      disabled={isSelf}
                      onValueChange={(v) => setStatus(Number(v))}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="0">正常</SelectItem>
                        <SelectItem value="1">禁用</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="user-level">用户等级</Label>
                    <Input
                      id="user-level"
                      type="number"
                      min={1}
                      max={99}
                      value={level}
                      onChange={(e) => setLevel(Math.max(1, Number(e.target.value) || 1))}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="user-signature">个性签名</Label>
                  <Textarea
                    id="user-signature"
                    rows={2}
                    value={signature}
                    onChange={(e) => setSignature(e.target.value)}
                  />
                </div>
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={() => setSelected(null)}>
                  取消
                </Button>
                <Button onClick={handleSaveUser} disabled={isPending}>
                  {isPending ? <Loader2 className="size-4 animate-spin" /> : null}
                  保存变更
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  )
}
