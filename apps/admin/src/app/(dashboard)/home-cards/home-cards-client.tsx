'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import {
  Image as ImageIcon,
  Loader2,
  Pencil,
  Plus,
  Send,
  Trash2,
} from 'lucide-react'
import {
  formatDateId,
  formatDateTime,
  getTodayDateId,
  HEX_COLOR_REGEX,
  HOME_CARD_TYPE_LABELS,
  KR_SIDE_LABELS,
  type HomeCardDTO,
  type HomeKrPreDTO,
  type KrSide,
  type PaginatedResult,
} from '@swing/shared'
import {
  createKrPreAction,
  deleteHomeCardAction,
  deleteKrPreAction,
  publishKrPreAction,
  toggleHomeCardStatusAction,
  updateKrPreAction,
} from '@/actions/home-cards'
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
import { ImageUploader } from '@/components/ui/image-uploader'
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'

interface Props {
  activeTab: 'pre' | 'cards'
  preResult: PaginatedResult<HomeKrPreDTO>
  cardsResult: PaginatedResult<HomeCardDTO>
  cosEnabled: boolean
  filters: {
    mode: string
    type: string
    status: string
    search: string
  }
}

interface KrFormState {
  id: number | null
  mode: '朝' | '夕'
  dateInput: string
  title: string
  author: string
  contentText: string
  image: string
  side: KrSide
  color: string
  status: number
}

const PRESET_COLORS = [
  { label: '宣纸', hex: '#EEE6D4' },
  { label: '天青', hex: '#E6F0F2' },
  { label: '竹青', hex: '#E8F0E8' },
  { label: '藕荷', hex: '#F2EBF0' },
  { label: '黛蓝', hex: '#DCE4EE' },
] as const

function createEmptyForm(): KrFormState {
  return {
    id: null,
    mode: '朝',
    dateInput: formatDateId(getTodayDateId()),
    title: '',
    author: '',
    contentText: '',
    image: '',
    side: 'right',
    color: '',
    status: 1,
  }
}

export function HomeCardsClient({
  activeTab,
  preResult,
  cardsResult,
  cosEnabled,
  filters,
}: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [feedback, setFeedback] = useState<{ type: 'success' | 'destructive'; text: string } | null>(
    null
  )
  const [searchInput, setSearchInput] = useState(filters.search)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [form, setForm] = useState<KrFormState>(createEmptyForm)
  const [uploading, setUploading] = useState(false)
  const [dialogError, setDialogError] = useState<string | null>(null)

  const navigate = (next: Record<string, string | number | undefined>) => {
    const sp = new URLSearchParams()
    const merged: Record<string, string | number | undefined> = {
      tab: activeTab,
      mode: filters.mode,
      type: filters.type,
      status: filters.status,
      search: filters.search,
      ...next,
    }
    for (const [k, v] of Object.entries(merged)) {
      if (v !== undefined && v !== '' && v !== 'all') {
        sp.set(k, String(v))
      }
    }
    router.push(`/home-cards?${sp.toString()}`)
  }

  const openCreateDialog = () => {
    setForm(createEmptyForm())
    setDialogError(null)
    setDialogOpen(true)
  }

  const openEditDialog = (item: HomeKrPreDTO) => {
    setForm({
      id: item.id,
      mode: item.mode === '夕' ? '夕' : '朝',
      dateInput: formatDateId(item.dateid),
      title: item.title,
      author: item.author,
      contentText: item.content.join('\n'),
      image: item.image ?? '',
      side: item.side === 'left' ? 'left' : 'right',
      color: item.color ?? '',
      status: item.status,
    })
    setDialogError(null)
    setDialogOpen(true)
  }

  const handleSaveKrPre = () => {
    startTransition(async () => {
      setFeedback(null)
      setDialogError(null)
      const res =
        form.id === null
          ? await createKrPreAction({
              mode: form.mode,
              dateInput: form.dateInput,
              title: form.title,
              author: form.author,
              contentText: form.contentText,
              image: form.image,
              side: form.side,
              color: form.color,
            })
          : await updateKrPreAction(form.id, {
              mode: form.mode,
              dateInput: form.dateInput,
              title: form.title,
              author: form.author,
              contentText: form.contentText,
              image: form.image,
              side: form.side,
              color: form.color,
              status: form.status,
            })

      if (res.ok) {
        setDialogOpen(false)
        setFeedback({ type: 'success', text: res.message ?? '已保存' })
        router.refresh()
      } else {
        setDialogError(res.message ?? '保存失败')
      }
    })
  }

  const handlePublish = (item: HomeKrPreDTO) => {
    if (!window.confirm(`确认将「${item.title} · ${item.author}」（${item.mode}）立即发布为首页卡片吗？`)) {
      return
    }
    startTransition(async () => {
      const res = await publishKrPreAction(item.id)
      setFeedback({
        type: res.ok ? 'success' : 'destructive',
        text: res.message ?? (res.ok ? '发布成功' : '发布失败'),
      })
      if (res.ok) router.refresh()
    })
  }

  const handleDeletePre = (id: number) => {
    if (!window.confirm(`确认删除排期 #${id}？此操作不可撤销。`)) return
    startTransition(async () => {
      const res = await deleteKrPreAction(id)
      setFeedback({
        type: res.ok ? 'success' : 'destructive',
        text: res.message ?? (res.ok ? '已删除' : '删除失败'),
      })
      if (res.ok) router.refresh()
    })
  }

  const handleToggleCard = (card: HomeCardDTO, checked: boolean) => {
    startTransition(async () => {
      const res = await toggleHomeCardStatusAction(card.id, checked ? 1 : 0)
      setFeedback({
        type: res.ok ? 'success' : 'destructive',
        text: res.message ?? '',
      })
      if (res.ok) router.refresh()
    })
  }

  const handleDeleteCard = (id: number) => {
    if (!window.confirm(`确认永久删除首页卡片 #${id}？`)) return
    startTransition(async () => {
      const res = await deleteHomeCardAction(id)
      setFeedback({
        type: res.ok ? 'success' : 'destructive',
        text: res.message ?? '',
      })
      if (res.ok) router.refresh()
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">五时一刻与首页卡片</h1>
          <p className="text-sm text-muted-foreground mt-1">
            编排每日朝 / 夕「五时一刻」预排期，并管理已下发至 App 首页的卡片状态
          </p>
        </div>
        <Button onClick={openCreateDialog}>
          <Plus className="size-4" />
          新建五时一刻排期
        </Button>
      </div>

      {feedback ? <Alert variant={feedback.type}>{feedback.text}</Alert> : null}

      <Tabs
        value={activeTab}
        onValueChange={(val) =>
          navigate({ tab: val, page: 1, mode: '', type: '', status: '', search: '' })
        }
      >
        <TabsList>
          <TabsTrigger value="pre">五时一刻排期 ({preResult.total})</TabsTrigger>
          <TabsTrigger value="cards">已发布首页卡片 ({cardsResult.total})</TabsTrigger>
        </TabsList>

        {/* Tab 1: HomeKrPre */}
        <TabsContent value="pre" className="space-y-4">
          <Card>
            <CardContent className="pt-6 space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <form
                  className="flex items-center gap-2 flex-1 min-w-[220px]"
                  onSubmit={(e) => {
                    e.preventDefault()
                    navigate({ tab: 'pre', search: searchInput, page: 1 })
                  }}
                >
                  <Input
                    placeholder="搜索诗词标题、作者或诗句..."
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    className="max-w-xs"
                  />
                  <Button type="submit" variant="secondary" size="sm">
                    搜索
                  </Button>
                </form>

                <Select
                  value={filters.mode || 'all'}
                  onValueChange={(v) => navigate({ tab: 'pre', mode: v, page: 1 })}
                >
                  <SelectTrigger className="w-28">
                    <SelectValue placeholder="时段" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">全部时段</SelectItem>
                    <SelectItem value="朝">朝 (05:15)</SelectItem>
                    <SelectItem value="夕">夕 (17:15)</SelectItem>
                  </SelectContent>
                </Select>

                <Select
                  value={filters.status || 'all'}
                  onValueChange={(v) => navigate({ tab: 'pre', status: v, page: 1 })}
                >
                  <SelectTrigger className="w-28">
                    <SelectValue placeholder="状态" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">全部状态</SelectItem>
                    <SelectItem value="1">启用</SelectItem>
                    <SelectItem value="0">停用</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>ID</TableHead>
                    <TableHead>日期 / 时段</TableHead>
                    <TableHead>诗词与摘句</TableHead>
                    <TableHead>文字位置 / 背景色</TableHead>
                    <TableHead>配图</TableHead>
                    <TableHead>状态</TableHead>
                    <TableHead className="text-right">操作</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {preResult.items.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                        暂无五时一刻排期数据
                      </TableCell>
                    </TableRow>
                  ) : (
                    preResult.items.map((item) => (
                      <TableRow key={item._id}>
                        <TableCell className="font-mono text-xs">#{item.id}</TableCell>
                        <TableCell className="whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <Badge variant={item.mode === '朝' ? 'warning' : 'secondary'}>
                              {item.mode}
                            </Badge>
                            <span className="font-mono text-xs">{formatDateId(item.dateid)}</span>
                          </div>
                        </TableCell>
                        <TableCell className="max-w-md">
                          <div className="font-medium">
                            {item.title} · <span className="text-muted-foreground">{item.author}</span>
                          </div>
                          <div className="text-xs text-muted-foreground font-serif mt-0.5 line-clamp-2">
                            {item.content.join(' / ')}
                          </div>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <Badge variant="outline">
                              {KR_SIDE_LABELS[item.side]} ({item.side})
                            </Badge>
                            {item.color ? (
                              <span
                                className="inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground"
                                title={`首页背景色 ${item.color}`}
                              >
                                <span
                                  className="size-3 rounded-full border border-black/15 shrink-0"
                                  style={{ backgroundColor: item.color }}
                                />
                                {item.color}
                              </span>
                            ) : null}
                          </div>
                        </TableCell>
                        <TableCell>
                          {item.image ? (
                            <a
                              href={item.image}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-block"
                            >
                              <img
                                src={item.image}
                                alt={item.title}
                                className="h-10 w-16 rounded object-cover border"
                              />
                            </a>
                          ) : (
                            <span className="text-xs text-muted-foreground inline-flex items-center gap-1">
                              <ImageIcon className="size-3.5" /> 无
                            </span>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant={item.status === 1 ? 'success' : 'outline'}>
                            {item.status === 1 ? '启用' : '停用'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handlePublish(item)}
                              disabled={isPending}
                              title="发布为首页卡片"
                            >
                              <Send className="size-3.5" />
                              发布
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => openEditDialog(item)}
                              disabled={isPending}
                              title="编辑"
                            >
                              <Pencil className="size-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleDeletePre(item.id)}
                              disabled={isPending}
                              title="删除"
                            >
                              <Trash2 className="size-4 text-destructive" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>

              <Pagination
                page={preResult.page}
                totalPages={preResult.totalPages}
                total={preResult.total}
                buildHref={(p) => {
                  const sp = new URLSearchParams({ tab: 'pre', page: String(p) })
                  if (filters.mode) sp.set('mode', filters.mode)
                  if (filters.status) sp.set('status', filters.status)
                  if (filters.search) sp.set('search', filters.search)
                  return `/home-cards?${sp.toString()}`
                }}
              />
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 2: Published HomeCards */}
        <TabsContent value="cards" className="space-y-4">
          <Card>
            <CardContent className="pt-6 space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <Select
                  value={filters.type || 'all'}
                  onValueChange={(v) => navigate({ tab: 'cards', type: v, page: 1 })}
                >
                  <SelectTrigger className="w-36">
                    <SelectValue placeholder="卡片类型" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">全部类型</SelectItem>
                    <SelectItem value="kr">五时一刻 (kr)</SelectItem>
                    <SelectItem value="hotPost">热帖推荐 (hotPost)</SelectItem>
                    <SelectItem value="readRank">阅读排行 (readRank)</SelectItem>
                  </SelectContent>
                </Select>

                <Select
                  value={filters.status || 'all'}
                  onValueChange={(v) => navigate({ tab: 'cards', status: v, page: 1 })}
                >
                  <SelectTrigger className="w-28">
                    <SelectValue placeholder="上线状态" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">全部状态</SelectItem>
                    <SelectItem value="1">在线</SelectItem>
                    <SelectItem value="0">已下线</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>ID</TableHead>
                    <TableHead>类型</TableHead>
                    <TableHead>卡片内容摘要</TableHead>
                    <TableHead>发布时间</TableHead>
                    <TableHead>在线状态</TableHead>
                    <TableHead className="text-right">操作</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {cardsResult.items.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                        暂无已发布首页卡片
                      </TableCell>
                    </TableRow>
                  ) : (
                    cardsResult.items.map((card) => {
                      const title = String(card.data?.title ?? `卡片 #${card.id}`)
                      const desc = String(card.data?.description ?? '')
                      const content = Array.isArray(card.data?.content)
                        ? (card.data.content as string[]).join(' / ')
                        : String(card.data?.content ?? '')
                      const img = typeof card.data?.image === 'string' ? card.data.image : ''

                      return (
                        <TableRow key={card._id}>
                          <TableCell className="font-mono text-xs">#{card.id}</TableCell>
                          <TableCell>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge variant="outline">
                                {HOME_CARD_TYPE_LABELS[card.type] ?? card.type}
                              </Badge>
                              {card.type === 'kr' &&
                              (card.data?.side === 'left' || card.data?.side === 'right') ? (
                                <Badge variant="secondary">
                                  {KR_SIDE_LABELS[card.data.side]}
                                </Badge>
                              ) : null}
                              {card.type === 'kr' &&
                              typeof card.data?.color === 'string' &&
                              card.data.color ? (
                                <span
                                  className="inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground"
                                  title={`首页背景色 ${card.data.color}`}
                                >
                                  <span
                                    className="size-3 rounded-full border border-black/15 shrink-0"
                                    style={{ backgroundColor: card.data.color }}
                                  />
                                  {card.data.color}
                                </span>
                              ) : null}
                            </div>
                          </TableCell>
                          <TableCell className="max-w-md">
                            <div className="flex items-start gap-3">
                              {img ? (
                                <img
                                  src={img}
                                  alt={title}
                                  className="h-11 w-16 shrink-0 rounded object-cover border"
                                />
                              ) : null}
                              <div className="min-w-0">
                                <div className="font-medium truncate">
                                  {title}
                                  {card.data?.author ? (
                                    <span className="text-muted-foreground font-normal">
                                      {' '}
                                      · {String(card.data.author)}
                                    </span>
                                  ) : null}
                                </div>
                                {desc ? (
                                  <div className="text-xs text-muted-foreground">{desc}</div>
                                ) : null}
                                {content ? (
                                  <div className="text-xs text-muted-foreground line-clamp-1 mt-0.5 font-serif">
                                    {content}
                                  </div>
                                ) : null}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                            {formatDateTime(card.createAt)}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <Switch
                                checked={card.status === 1}
                                disabled={isPending}
                                onCheckedChange={(checked) => handleToggleCard(card, checked)}
                              />
                              <span className="text-xs text-muted-foreground">
                                {card.status === 1 ? '在线' : '下线'}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleDeleteCard(card.id)}
                              disabled={isPending}
                              title="删除卡片"
                            >
                              <Trash2 className="size-4 text-destructive" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      )
                    })
                  )}
                </TableBody>
              </Table>

              <Pagination
                page={cardsResult.page}
                totalPages={cardsResult.totalPages}
                total={cardsResult.total}
                buildHref={(p) => {
                  const sp = new URLSearchParams({ tab: 'cards', page: String(p) })
                  if (filters.type) sp.set('type', filters.type)
                  if (filters.status) sp.set('status', filters.status)
                  return `/home-cards?${sp.toString()}`
                }}
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Create / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{form.id === null ? '新建五时一刻排期' : `编辑排期 #${form.id}`}</DialogTitle>
            <DialogDescription>
              填写诗词标题与作者需与诗词库保持一致，便于定时任务或一键发布时自动关联原诗。
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-2">
            {dialogError ? <Alert variant="destructive">{dialogError}</Alert> : null}

            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>时段</Label>
                <Select
                  value={form.mode}
                  onValueChange={(v) => setForm((f) => ({ ...f, mode: v === '夕' ? '夕' : '朝' }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="朝">朝（05:15）</SelectItem>
                    <SelectItem value="夕">夕（17:15）</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="kr-date">排期日期</Label>
                <Input
                  id="kr-date"
                  type="date"
                  value={form.dateInput}
                  onChange={(e) => setForm((f) => ({ ...f, dateInput: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label>文字渲染位置 (side)</Label>
                <Select
                  value={form.side}
                  onValueChange={(v) =>
                    setForm((f) => ({ ...f, side: v === 'left' ? 'left' : 'right' }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="right">右侧 (right)</SelectItem>
                    <SelectItem value="left">左侧 (left)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="kr-title">诗词标题</Label>
                <Input
                  id="kr-title"
                  placeholder="例如：静夜思"
                  value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="kr-author">作者</Label>
                <Input
                  id="kr-author"
                  placeholder="例如：李白"
                  value={form.author}
                  onChange={(e) => setForm((f) => ({ ...f, author: e.target.value }))}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="kr-content">摘录诗句（每行一句）</Label>
              <Textarea
                id="kr-content"
                rows={4}
                placeholder={'床前明月光\n疑是地上霜'}
                value={form.contentText}
                onChange={(e) => setForm((f) => ({ ...f, contentText: e.target.value }))}
                className="font-serif"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="kr-color">首页背景色（可选，留空使用 App 默认主题背景）</Label>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="color"
                  aria-label="选择背景色"
                  value={
                    HEX_COLOR_REGEX.test(form.color.trim())
                      ? form.color.trim().startsWith('#')
                        ? form.color.trim()
                        : `#${form.color.trim()}`
                      : '#EEE6D4'
                  }
                  onChange={(e) => setForm((f) => ({ ...f, color: e.target.value.toUpperCase() }))}
                  className="h-9 w-11 cursor-pointer rounded-md border border-input bg-card p-1"
                />
                <Input
                  id="kr-color"
                  placeholder="例如：#EEE6D4（留空为默认）"
                  value={form.color}
                  onChange={(e) => setForm((f) => ({ ...f, color: e.target.value }))}
                  className="w-48 font-mono"
                />
                {form.color ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setForm((f) => ({ ...f, color: '' }))}
                  >
                    清除（使用默认）
                  </Button>
                ) : null}
              </div>
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <span className="text-xs text-muted-foreground mr-1">常用色：</span>
                {PRESET_COLORS.map((preset) => (
                  <button
                    key={preset.hex}
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, color: preset.hex }))}
                    className="inline-flex items-center gap-1 rounded-md border bg-card px-2 py-0.5 text-xs hover:bg-accent cursor-pointer"
                  >
                    <span
                      className="size-3 rounded-full border border-black/15"
                      style={{ backgroundColor: preset.hex }}
                    />
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <Label>配图（可选）</Label>
              <ImageUploader
                value={form.image}
                onChange={(url) => setForm((f) => ({ ...f, image: url }))}
                onUploadingChange={setUploading}
                folder="kr"
                cosEnabled={cosEnabled}
                disabled={isPending}
              />
            </div>

            {form.id !== null ? (
              <div className="flex items-center justify-between rounded-lg border px-3 py-2">
                <Label htmlFor="kr-status" className="cursor-pointer">
                  启用该排期
                </Label>
                <Switch
                  id="kr-status"
                  checked={form.status === 1}
                  onCheckedChange={(checked) => setForm((f) => ({ ...f, status: checked ? 1 : 0 }))}
                />
              </div>
            ) : null}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              取消
            </Button>
            <Button onClick={handleSaveKrPre} disabled={isPending || uploading}>
              {isPending ? <Loader2 className="size-4 animate-spin" /> : null}
              保存排期
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
