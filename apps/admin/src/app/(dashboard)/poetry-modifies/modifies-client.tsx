'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { CheckCircle2, Loader2 } from 'lucide-react'
import {
  DYNASTIES,
  formatDateTime,
  POETRY_MODIFY_STATUS,
  type PaginatedResult,
  type PoetryModifyDTO,
} from '@swing/shared'
import { reviewPoetryModifyAction } from '@/actions/poetry-modifies'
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
import { Switch } from '@/components/ui/switch'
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
  result: PaginatedResult<PoetryModifyDTO>
  filters: { status: string; search: string }
}

function statusVariant(status: string): 'warning' | 'success' | 'secondary' {
  if (status === POETRY_MODIFY_STATUS.PENDING) return 'warning'
  if (status === POETRY_MODIFY_STATUS.RESOLVED) return 'success'
  return 'secondary'
}

export function ModifiesClient({ result, filters }: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [searchInput, setSearchInput] = useState(filters.search)
  const [feedback, setFeedback] = useState<{ type: 'success' | 'destructive'; text: string } | null>(
    null
  )

  const [selected, setSelected] = useState<PoetryModifyDTO | null>(null)
  const [nextStatus, setNextStatus] = useState<string>(POETRY_MODIFY_STATUS.RESOLVED)
  const [replyContent, setReplyContent] = useState('')
  const [applyPoetryEdit, setApplyPoetryEdit] = useState(false)
  const [poetryTitle, setPoetryTitle] = useState('')
  const [poetryAuthor, setPoetryAuthor] = useState('')
  const [poetryDynasty, setPoetryDynasty] = useState('')
  const [poetryDesc, setPoetryDesc] = useState('')
  const [poetryParagraphsText, setPoetryParagraphsText] = useState('')

  const navigate = (next: Record<string, string | number | undefined>) => {
    const sp = new URLSearchParams()
    const merged = { status: filters.status, search: filters.search, ...next }
    for (const [k, v] of Object.entries(merged)) {
      if (v !== undefined && v !== '' && v !== 'all') {
        sp.set(k, String(v))
      }
    }
    router.push(`/poetry-modifies?${sp.toString()}`)
  }

  const openReview = (item: PoetryModifyDTO) => {
    setSelected(item)
    setNextStatus(
      item.status === POETRY_MODIFY_STATUS.PENDING ? POETRY_MODIFY_STATUS.RESOLVED : item.status
    )
    setReplyContent(item.reply?.content ?? '')
    setApplyPoetryEdit(false)
    setPoetryTitle(item.poetry?.title ?? '')
    setPoetryAuthor(item.poetry?.author ?? '')
    setPoetryDynasty(item.poetry?.dynasty ?? '')
    setPoetryDesc(item.poetry?.desc ?? '')
    setPoetryParagraphsText((item.poetry?.paragraphs ?? []).join('\n'))
  }

  const handleSubmitReview = () => {
    if (!selected) return
    startTransition(async () => {
      setFeedback(null)
      const res = await reviewPoetryModifyAction({
        id: selected.id,
        status: nextStatus as '待处理' | '已处理' | '已忽略',
        replyContent,
        applyPoetryEdit: applyPoetryEdit && Boolean(selected.poetry),
        poetryTitle,
        poetryAuthor,
        poetryDynasty,
        poetryDesc,
        poetryParagraphsText,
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">诗词勘误审核</h1>
        <p className="text-sm text-muted-foreground mt-1">
          审核用户提交的诗词错字、标点与注释反馈，支持回复用户并一键回写诗词库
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
                placeholder="搜索勘误内容或诗词 PID..."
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
              onValueChange={(v) => navigate({ status: v, page: 1 })}
            >
              <SelectTrigger className="w-36">
                <SelectValue placeholder="审核状态" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">全部状态</SelectItem>
                <SelectItem value={POETRY_MODIFY_STATUS.PENDING}>待处理</SelectItem>
                <SelectItem value={POETRY_MODIFY_STATUS.RESOLVED}>已处理</SelectItem>
                <SelectItem value={POETRY_MODIFY_STATUS.IGNORED}>已忽略</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>ID</TableHead>
                <TableHead>关联诗词</TableHead>
                <TableHead>用户反馈内容</TableHead>
                <TableHead>提交人 / 时间</TableHead>
                <TableHead>状态</TableHead>
                <TableHead className="text-right">操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {result.items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                    暂无符合条件的勘误记录
                  </TableCell>
                </TableRow>
              ) : (
                result.items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-mono text-xs">#{item.id}</TableCell>
                    <TableCell className="max-w-[220px]">
                      {item.poetry ? (
                        <div>
                          <div className="font-medium truncate">{item.poetry.title}</div>
                          <div className="text-xs text-muted-foreground">
                            [{item.poetry.dynasty || '未知'}] {item.poetry.author}
                          </div>
                        </div>
                      ) : (
                        <span className="font-mono text-xs text-muted-foreground">{item.pid}</span>
                      )}
                    </TableCell>
                    <TableCell className="max-w-md">
                      <p className="line-clamp-2 text-sm">{item.content}</p>
                      {item.reply?.content ? (
                        <p className="text-xs text-muted-foreground mt-1 line-clamp-1">
                          已回复：{item.reply.content}
                        </p>
                      ) : null}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <div className="text-sm">
                        {item.submitter?.username ?? `UID #${item.uid}`}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {formatDateTime(item.createAt ?? item.date)}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={statusVariant(item.status)}>{item.status}</Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button variant="outline" size="sm" onClick={() => openReview(item)}>
                        <CheckCircle2 className="size-3.5" />
                        处理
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
              if (filters.status && filters.status !== 'all') sp.set('status', filters.status)
              if (filters.search) sp.set('search', filters.search)
              return `/poetry-modifies?${sp.toString()}`
            }}
          />
        </CardContent>
      </Card>

      {/* Review Dialog */}
      <Dialog open={Boolean(selected)} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="max-w-3xl">
          {selected ? (
            <>
              <DialogHeader>
                <DialogTitle>审核诗词勘误 #{selected.id}</DialogTitle>
                <DialogDescription>
                  提交人：{selected.submitter?.username ?? `UID #${selected.uid}`} · PID:{' '}
                  {selected.pid}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4">
                <div className="rounded-lg border bg-muted/40 p-4 space-y-1.5">
                  <p className="text-xs font-medium text-muted-foreground">用户反馈内容</p>
                  <p className="text-sm whitespace-pre-wrap">{selected.content}</p>
                </div>

                {selected.poetry ? (
                  <div className="rounded-lg border p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="font-serif text-base font-semibold">
                          {selected.poetry.title}
                        </h4>
                        <p className="text-xs text-muted-foreground">
                          [{selected.poetry.dynasty || '未知'}] {selected.poetry.author}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Switch
                          id="apply-poetry-edit"
                          checked={applyPoetryEdit}
                          onCheckedChange={setApplyPoetryEdit}
                        />
                        <Label htmlFor="apply-poetry-edit" className="cursor-pointer text-xs">
                          同步修改诗词原文
                        </Label>
                      </div>
                    </div>

                    {!applyPoetryEdit ? (
                      <div className="font-serif text-sm space-y-1 text-foreground/90 max-h-40 overflow-y-auto pt-1">
                        {selected.poetry.paragraphs.map((line, i) => (
                          <p key={i}>{line}</p>
                        ))}
                      </div>
                    ) : (
                      <div className="space-y-3 pt-2">
                        <div className="grid grid-cols-3 gap-3">
                          <div className="space-y-1">
                            <Label className="text-xs">标题</Label>
                            <Input
                              value={poetryTitle}
                              onChange={(e) => setPoetryTitle(e.target.value)}
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs">作者</Label>
                            <Input
                              value={poetryAuthor}
                              onChange={(e) => setPoetryAuthor(e.target.value)}
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs">朝代</Label>
                            <Select value={poetryDynasty || '__none'} onValueChange={(v) => setPoetryDynasty(v === '__none' ? '' : v)}>
                              <SelectTrigger>
                                <SelectValue placeholder="选择朝代" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="__none">未指定</SelectItem>
                                {DYNASTIES.map((d) => (
                                  <SelectItem key={d} value={d}>
                                    {d}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">正文段落（每行一段）</Label>
                          <Textarea
                            rows={5}
                            className="font-serif"
                            value={poetryParagraphsText}
                            onChange={(e) => setPoetryParagraphsText(e.target.value)}
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">题解 / 简介</Label>
                          <Textarea
                            rows={2}
                            value={poetryDesc}
                            onChange={(e) => setPoetryDesc(e.target.value)}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <Alert>未能通过 PID 在诗词库中定位到原文，仅可更新勘误状态与回复。</Alert>
                )}

                <Separator />

                <div className="grid sm:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label>处理状态</Label>
                    <Select value={nextStatus} onValueChange={setNextStatus}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={POETRY_MODIFY_STATUS.RESOLVED}>已处理</SelectItem>
                        <SelectItem value={POETRY_MODIFY_STATUS.IGNORED}>已忽略</SelectItem>
                        <SelectItem value={POETRY_MODIFY_STATUS.PENDING}>待处理</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="sm:col-span-2 space-y-2">
                    <Label htmlFor="modify-reply">官方回复（展示给提交用户）</Label>
                    <Textarea
                      id="modify-reply"
                      rows={3}
                      placeholder="例如：感谢反馈，已核对并修正原文。"
                      value={replyContent}
                      onChange={(e) => setReplyContent(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={() => setSelected(null)}>
                  取消
                </Button>
                <Button onClick={handleSubmitReview} disabled={isPending}>
                  {isPending ? <Loader2 className="size-4 animate-spin" /> : null}
                  提交审核
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  )
}
