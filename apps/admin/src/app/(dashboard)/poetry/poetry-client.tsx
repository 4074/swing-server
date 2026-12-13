'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { Loader2, Pencil } from 'lucide-react'
import { DYNASTIES, type PaginatedResult, type PoetryDTO } from '@swing/shared'
import { updatePoetryAction } from '@/actions/poetry'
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
  result: PaginatedResult<PoetryDTO>
  filters: { search: string; dynasty: string; status: string }
}

export function PoetryClient({ result, filters }: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [searchInput, setSearchInput] = useState(filters.search)
  const [feedback, setFeedback] = useState<{ type: 'success' | 'destructive'; text: string } | null>(
    null
  )

  const [editing, setEditing] = useState<PoetryDTO | null>(null)
  const [title, setTitle] = useState('')
  const [author, setAuthor] = useState('')
  const [dynasty, setDynasty] = useState('')
  const [desc, setDesc] = useState('')
  const [paragraphsText, setParagraphsText] = useState('')
  const [tagsText, setTagsText] = useState('')
  const [translateText, setTranslateText] = useState('')
  const [annotateText, setAnnotateText] = useState('')
  const [appreciationText, setAppreciationText] = useState('')
  const [status, setStatus] = useState(1)

  const navigate = (next: Record<string, string | number | undefined>) => {
    const sp = new URLSearchParams()
    const merged = {
      search: filters.search,
      dynasty: filters.dynasty,
      status: filters.status,
      ...next,
    }
    for (const [k, v] of Object.entries(merged)) {
      if (v !== undefined && v !== '' && v !== 'all') {
        sp.set(k, String(v))
      }
    }
    router.push(`/poetry?${sp.toString()}`)
  }

  const openEdit = (item: PoetryDTO) => {
    setEditing(item)
    setTitle(item.title)
    setAuthor(item.author)
    setDynasty(item.dynasty)
    setDesc(item.desc)
    setParagraphsText(item.paragraphs.join('\n'))
    setTagsText(item.tags.join(', '))
    setTranslateText(item.translate.join('\n'))
    setAnnotateText(item.annotate.join('\n'))
    setAppreciationText(item.appreciation.join('\n'))
    setStatus(item.status)
  }

  const handleSave = () => {
    if (!editing) return
    startTransition(async () => {
      setFeedback(null)
      const res = await updatePoetryAction({
        poetryId: editing._id,
        title,
        author,
        dynasty,
        desc,
        paragraphsText,
        tagsText,
        translateText,
        annotateText,
        appreciationText,
        status,
      })
      if (res.ok) {
        setEditing(null)
        setFeedback({ type: 'success', text: res.message ?? '已更新' })
        router.refresh()
      } else {
        setFeedback({ type: 'destructive', text: res.message ?? '更新失败' })
      }
    })
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">诗词库管理</h1>
        <p className="text-sm text-muted-foreground mt-1">
          检索与维护 `poetrys` 诗词原文、译文、注释与赏析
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
                placeholder="搜索诗名、作者或诗句..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="max-w-xs"
              />
              <Button type="submit" variant="secondary" size="sm">
                搜索
              </Button>
            </form>

            <Select
              value={filters.dynasty || 'all'}
              onValueChange={(v) => navigate({ dynasty: v, page: 1 })}
            >
              <SelectTrigger className="w-32">
                <SelectValue placeholder="朝代" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">全部朝代</SelectItem>
                {DYNASTIES.map((d) => (
                  <SelectItem key={d} value={d}>
                    {d}
                  </SelectItem>
                ))}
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
                <SelectItem value="1">正常</SelectItem>
                <SelectItem value="0">隐藏</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>诗词标题</TableHead>
                <TableHead>朝代 / 作者</TableHead>
                <TableHead>正文摘录</TableHead>
                <TableHead>标签</TableHead>
                <TableHead>状态</TableHead>
                <TableHead className="text-right">操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {result.items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                    暂无匹配的诗词记录
                  </TableCell>
                </TableRow>
              ) : (
                result.items.map((item) => (
                  <TableRow key={item._id}>
                    <TableCell className="font-medium max-w-[200px] truncate">
                      {item.title}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <span className="text-xs text-muted-foreground mr-1">
                        [{item.dynasty || '未知'}]
                      </span>
                      <span>{item.author}</span>
                    </TableCell>
                    <TableCell className="max-w-md font-serif text-sm text-muted-foreground">
                      <span className="line-clamp-1">{item.paragraphs.join(' ')}</span>
                    </TableCell>
                    <TableCell className="max-w-[160px]">
                      <div className="flex flex-wrap gap-1">
                        {item.tags.slice(0, 3).map((tag) => (
                          <Badge key={tag} variant="secondary" className="text-[11px]">
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={item.status === 1 ? 'success' : 'secondary'}>
                        {item.status === 1 ? '正常' : '隐藏'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button variant="outline" size="sm" onClick={() => openEdit(item)}>
                        <Pencil className="size-3.5" />
                        编辑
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
              if (filters.dynasty) sp.set('dynasty', filters.dynasty)
              if (filters.status) sp.set('status', filters.status)
              return `/poetry?${sp.toString()}`
            }}
          />
        </CardContent>
      </Card>

      <Dialog open={Boolean(editing)} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-w-3xl">
          {editing ? (
            <>
              <DialogHeader>
                <DialogTitle>编辑诗词：{editing.title}</DialogTitle>
                <DialogDescription>ObjectId: {editing._id}</DialogDescription>
              </DialogHeader>

              <div className="grid gap-4 py-2">
                <div className="grid sm:grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <Label>标题</Label>
                    <Input value={title} onChange={(e) => setTitle(e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>作者</Label>
                    <Input value={author} onChange={(e) => setAuthor(e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>朝代</Label>
                    <Select
                      value={dynasty || '__none'}
                      onValueChange={(v) => setDynasty(v === '__none' ? '' : v)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="朝代" />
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

                <div className="space-y-1.5">
                  <Label>正文段落（每行一段）</Label>
                  <Textarea
                    rows={5}
                    className="font-serif"
                    value={paragraphsText}
                    onChange={(e) => setParagraphsText(e.target.value)}
                  />
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>标签（逗号分隔）</Label>
                    <Input value={tagsText} onChange={(e) => setTagsText(e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>简介 / 题解</Label>
                    <Input value={desc} onChange={(e) => setDesc(e.target.value)} />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label>译文（每行一段）</Label>
                  <Textarea
                    rows={3}
                    value={translateText}
                    onChange={(e) => setTranslateText(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>注释（每行一条）</Label>
                  <Textarea
                    rows={3}
                    value={annotateText}
                    onChange={(e) => setAnnotateText(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>赏析（每行一段）</Label>
                  <Textarea
                    rows={3}
                    value={appreciationText}
                    onChange={(e) => setAppreciationText(e.target.value)}
                  />
                </div>

                <div className="flex items-center justify-between rounded-lg border px-3 py-2">
                  <Label htmlFor="poetry-status" className="cursor-pointer">
                    对外展示该诗词
                  </Label>
                  <Switch
                    id="poetry-status"
                    checked={status === 1}
                    onCheckedChange={(checked) => setStatus(checked ? 1 : 0)}
                  />
                </div>
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={() => setEditing(null)}>
                  取消
                </Button>
                <Button onClick={handleSave} disabled={isPending}>
                  {isPending ? <Loader2 className="size-4 animate-spin" /> : null}
                  保存更改
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  )
}
