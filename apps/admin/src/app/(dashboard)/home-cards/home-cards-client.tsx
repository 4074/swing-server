'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState, useTransition } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Loader2,
  Pencil,
  Plus,
  Smartphone,
  Trash2,
  Trophy,
  X,
} from 'lucide-react'
import {
  computeKrPublishAt,
  extractKrColor,
  formatDateId,
  formatDateTime,
  getTodayDateId,
  HEX_COLOR_REGEX,
  HOME_CARD_TYPE_LABELS,
  KR_SIDE_LABELS,
  parseDateId,
  type HomeCardDTO,
  type KrSide,
  type PaginatedResult,
} from '@swing/shared'
import {
  createKrCardAction,
  deleteHomeCardAction,
  toggleHomeCardStatusAction,
  updateKrCardAction,
} from '@/actions/home-cards'
import { Pagination } from '@/components/common/pagination'
import {
  extractReadRankEntries,
  homeCardDtoToPreview,
  IosPhonePreview,
  krDraftToPreviewCard,
  type PreviewCardPayload,
} from '@/components/home-cards/ios-card-preview'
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
import { Textarea } from '@/components/ui/textarea'

interface Props {
  cardsResult: PaginatedResult<HomeCardDTO>
  cosEnabled: boolean
  nowMs: number
  filters: {
    type: string
    visibility: string
    search: string
  }
}

interface KrCardFormState {
  cardId: string | null
  mode: '朝' | '夕'
  dateInput: string
  publishImmediately: boolean
  poetryTitle: string
  author: string
  description: string
  contentText: string
  image: string
  side: KrSide
  color: {
    background: string
    text: string
  }
  status: number
}

const PRESET_BACKGROUND_COLORS = [
  { label: '宣纸', hex: '#EEE6D4' },
  { label: '天青', hex: '#E6F0F2' },
  { label: '竹青', hex: '#E8F0E8' },
  { label: '藕荷', hex: '#F2EBF0' },
  { label: '黛蓝', hex: '#DCE4EE' },
] as const

const PRESET_TEXT_COLORS = [
  { label: '墨黑', hex: '#242424' },
  { label: '月白', hex: '#FFFFFF' },
  { label: '素灰', hex: '#F5F5F0' },
  { label: '黛青', hex: '#2C3E50' },
  { label: '赭褐', hex: '#4A3728' },
] as const

function createEmptyForm(): KrCardFormState {
  return {
    cardId: null,
    mode: '朝',
    dateInput: formatDateId(getTodayDateId()),
    publishImmediately: false,
    poetryTitle: '',
    author: '',
    description: '',
    contentText: '',
    image: '',
    side: 'right',
    color: {
      background: '',
      text: '',
    },
    status: 1,
  }
}

function getCardDateInput(card: HomeCardDTO): string {
  const rawDateId = card.data?.dateid
  if (typeof rawDateId === 'number' || typeof rawDateId === 'string') {
    const formatted = formatDateId(rawDateId)
    if (/^\d{4}-\d{2}-\d{2}$/.test(formatted)) return formatted
  }
  return formatDateId(getTodayDateId(8, new Date(card.publishAtMs)))
}

export function HomeCardsClient({ cardsResult, cosEnabled, nowMs, filters }: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [feedback, setFeedback] = useState<{ type: 'success' | 'destructive'; text: string } | null>(
    null
  )
  const [searchInput, setSearchInput] = useState(filters.search)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [form, setForm] = useState<KrCardFormState>(createEmptyForm)
  const [uploading, setUploading] = useState(false)
  const [dialogError, setDialogError] = useState<string | null>(null)

  const [previewOpen, setPreviewOpen] = useState(false)
  const [selectedPreviewKey, setSelectedPreviewKey] = useState<string | null>(null)
  const [isCompactViewport, setIsCompactViewport] = useState(false)

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1279px)')
    const sync = () => setIsCompactViewport(mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])

  const previewList: Array<{ key: string; label: string; payload: PreviewCardPayload }> =
    cardsResult.items.map((card) => ({
      key: card._id,
      label: `${HOME_CARD_TYPE_LABELS[card.type] ?? card.type} · ${formatDateTime(card.publishAtMs)}`,
      payload: homeCardDtoToPreview(card),
    }))

  const activePreviewIndex = Math.max(
    0,
    previewList.findIndex((entry) => entry.key === selectedPreviewKey)
  )
  const activePreviewEntry = previewList[activePreviewIndex] ?? null

  const openPreviewFor = (key: string) => {
    setSelectedPreviewKey(key)
    setPreviewOpen(true)
  }

  const togglePreviewPanel = () => {
    if (previewOpen) {
      setPreviewOpen(false)
    } else {
      if (!selectedPreviewKey && previewList[0]) {
        setSelectedPreviewKey(previewList[0].key)
      }
      setPreviewOpen(true)
    }
  }

  const stepPreview = (delta: -1 | 1) => {
    if (previewList.length === 0) return
    const nextIdx = Math.max(0, Math.min(previewList.length - 1, activePreviewIndex + delta))
    setSelectedPreviewKey(previewList[nextIdx].key)
  }

  const navigate = (next: Record<string, string | number | undefined>) => {
    const sp = new URLSearchParams()
    const merged: Record<string, string | number | undefined> = {
      type: filters.type,
      visibility: filters.visibility,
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

  const openEditKrDialog = (card: HomeCardDTO) => {
    const rawContent = Array.isArray(card.data?.content)
      ? (card.data.content as unknown[]).map((line) => String(line))
      : []
    const parsedColor = extractKrColor(card.data?.color)
    setForm({
      cardId: card._id,
      mode: card.data?.mode === '夕' ? '夕' : '朝',
      dateInput: getCardDateInput(card),
      publishImmediately: false,
      poetryTitle: String(card.data?.poetryTitle ?? ''),
      author: String(card.data?.author ?? ''),
      description: String(card.data?.description ?? ''),
      contentText: rawContent.join('\n'),
      image: typeof card.data?.image === 'string' ? card.data.image : '',
      side: card.data?.side === 'left' ? 'left' : 'right',
      color: {
        background: parsedColor.background ?? '',
        text: parsedColor.text ?? '',
      },
      status: card.status,
    })
    setDialogError(null)
    setDialogOpen(true)
  }

  const handleSaveKrCard = () => {
    startTransition(async () => {
      setFeedback(null)
      setDialogError(null)
      const payload = {
        mode: form.mode,
        dateInput: form.dateInput,
        publishImmediately: form.publishImmediately,
        poetryTitle: form.poetryTitle,
        author: form.author,
        description: form.description,
        contentText: form.contentText,
        image: form.image,
        side: form.side,
        color: form.color,
        status: form.status,
      }
      const res =
        form.cardId === null
          ? await createKrCardAction(payload)
          : await updateKrCardAction(form.cardId, payload)

      if (res.ok) {
        setDialogOpen(false)
        setFeedback({ type: 'success', text: res.message ?? '已保存' })
        router.refresh()
      } else {
        setDialogError(res.message ?? '保存失败')
      }
    })
  }

  const handleToggleCard = (card: HomeCardDTO, checked: boolean) => {
    startTransition(async () => {
      const res = await toggleHomeCardStatusAction(card._id, checked ? 1 : 0)
      setFeedback({
        type: res.ok ? 'success' : 'destructive',
        text: res.message ?? '',
      })
      if (res.ok) router.refresh()
    })
  }

  const handleDeleteCard = (card: HomeCardDTO) => {
    if (!window.confirm(`确认永久删除该首页卡片（${formatDateTime(card.publishAtMs)}）？`)) return
    startTransition(async () => {
      const res = await deleteHomeCardAction(card._id)
      setFeedback({
        type: res.ok ? 'success' : 'destructive',
        text: res.message ?? '',
      })
      if (res.ok) router.refresh()
    })
  }

  const parsedFormDateId = parseDateId(form.dateInput)
  const scheduledPublishLabel = form.publishImmediately
    ? '保存后立即生效'
    : parsedFormDateId
      ? `将于 ${formatDateTime(computeKrPublishAt(parsedFormDateId, form.mode))} 自动上线`
      : '请选择有效日期'

  const liveFormPreviewCard = krDraftToPreviewCard({
    _id: form.cardId,
    mode: form.mode,
    author: form.author,
    content: form.contentText
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean),
    dateid: form.dateInput,
    description: form.description,
    image: form.image,
    side: form.side,
    color: form.color,
  })

  const previewPanelBody = activePreviewEntry ? (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-medium truncate">{activePreviewEntry.label}</p>
          <p className="text-xs text-muted-foreground">
            第 {activePreviewIndex + 1} / {previewList.length} 张 · iOS 首页模拟渲染
          </p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-8"
            disabled={activePreviewIndex <= 0}
            onClick={() => stepPreview(-1)}
            title="上一张"
          >
            <ChevronLeft className="size-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-8"
            disabled={activePreviewIndex >= previewList.length - 1}
            onClick={() => stepPreview(1)}
            title="下一张"
          >
            <ChevronRight className="size-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-8 hidden xl:inline-flex"
            onClick={() => setPreviewOpen(false)}
            title="关闭预览面板"
          >
            <X className="size-4" />
          </Button>
        </div>
      </div>

      <IosPhonePreview card={activePreviewEntry.payload} />

      <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-muted-foreground">
        {activePreviewEntry.payload.type === 'kr' ? (
          (() => {
            const previewColor = extractKrColor(activePreviewEntry.payload.data?.color)
            return (
              <>
                <Badge variant="outline">
                  位置：
                  {activePreviewEntry.payload.data?.side === 'left' ? '左侧 (left)' : '右侧 (right)'}
                </Badge>
                <Badge variant="outline" className="gap-1.5 font-mono">
                  <span
                    className="size-2.5 rounded-full border border-black/15"
                    style={{
                      backgroundColor: previewColor.background ?? '#F4F4F4',
                    }}
                  />
                  {previewColor.background ? `背景 ${previewColor.background}` : '默认背景色'}
                </Badge>
                {previewColor.text ? (
                  <Badge variant="outline" className="gap-1.5 font-mono">
                    <span
                      className="size-2.5 rounded-full border border-black/15"
                      style={{
                        backgroundColor: previewColor.text,
                      }}
                    />
                    文字 {previewColor.text}
                  </Badge>
                ) : null}
              </>
            )
          })()
        ) : activePreviewEntry.payload.type === 'readRank' ? (
          <Badge variant="outline">
            上榜人数：{extractReadRankEntries(activePreviewEntry.payload.data).length} 人
          </Badge>
        ) : null}
      </div>
    </div>
  ) : (
    <div className="py-12 text-center text-sm text-muted-foreground">当前列表暂无可预览卡片</div>
  )

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">首页卡片管理</h1>
          <p className="text-sm text-muted-foreground mt-1">
            按发布时间（publishAt）统一管理当前与未来定时「五时一刻」、热帖推荐与阅读排行卡片
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant={previewOpen ? 'secondary' : 'outline'}
            onClick={togglePreviewPanel}
            disabled={previewList.length === 0}
          >
            <Smartphone className="size-4" />
            {previewOpen ? '收起 iOS 预览' : 'iOS 预览面板'}
          </Button>
          <Button onClick={openCreateDialog}>
            <Plus className="size-4" />
            新建五时一刻卡片
          </Button>
        </div>
      </div>

      {feedback ? <Alert variant={feedback.type}>{feedback.text}</Alert> : null}

      <div
        className={
          previewOpen ? 'grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px] items-start' : undefined
        }
      >
        <div className="min-w-0">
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
                    placeholder="搜索诗名、作者、诗句或动态内容..."
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    className="max-w-xs"
                  />
                  <Button type="submit" variant="secondary" size="sm">
                    搜索
                  </Button>
                </form>

                <Select
                  value={filters.type || 'all'}
                  onValueChange={(v) => navigate({ type: v, page: 1 })}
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
                  value={filters.visibility || 'all'}
                  onValueChange={(v) => navigate({ visibility: v, page: 1 })}
                >
                  <SelectTrigger className="w-36">
                    <SelectValue placeholder="发布状态" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">全部状态</SelectItem>
                    <SelectItem value="scheduled">定时待发布</SelectItem>
                    <SelectItem value="live">已上线</SelectItem>
                    <SelectItem value="offline">已下线</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>发布时间</TableHead>
                    <TableHead>类型 / 样式</TableHead>
                    <TableHead>卡片内容</TableHead>
                    <TableHead>启用</TableHead>
                    <TableHead className="text-right">操作</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {cardsResult.items.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                        暂无符合条件的首页卡片
                      </TableCell>
                    </TableRow>
                  ) : (
                    cardsResult.items.map((card) => {
                      const title = String(card.data?.title ?? '首页卡片')
                      const poetryTitle = String(card.data?.poetryTitle ?? '')
                      const desc = String(card.data?.description ?? '')
                      const content = Array.isArray(card.data?.content)
                        ? (card.data.content as string[]).join(' / ')
                        : String(card.data?.content ?? '')
                      const img = typeof card.data?.image === 'string' ? card.data.image : ''
                      const readRankEntries =
                        card.type === 'readRank' ? extractReadRankEntries(card.data) : []
                      const hotPostAuthor =
                        card.type === 'hotPost' &&
                        card.data?.author &&
                        typeof card.data.author === 'object'
                          ? (card.data.author as { username?: string })
                          : undefined
                      const hotPostPoetry =
                        card.type === 'hotPost' &&
                        card.data?.poetry &&
                        typeof card.data.poetry === 'object'
                          ? (card.data.poetry as { title?: string; author?: string })
                          : undefined
                      const isScheduled = card.status === 1 && card.publishAtMs > nowMs
                      const isPreviewSelected =
                        previewOpen && activePreviewEntry?.key === card._id

                      return (
                        <TableRow
                          key={card._id}
                          data-state={isPreviewSelected ? 'selected' : undefined}
                        >
                          <TableCell className="whitespace-nowrap">
                            <div className="font-mono text-xs text-foreground">
                              {formatDateTime(card.publishAtMs)}
                            </div>
                            <div className="mt-1">
                              {card.status === 0 ? (
                                <Badge variant="secondary" className="text-[11px]">
                                  已下线
                                </Badge>
                              ) : isScheduled ? (
                                <Badge variant="warning" className="text-[11px] gap-1">
                                  <Clock className="size-3" />
                                  定时待发布
                                </Badge>
                              ) : (
                                <Badge variant="success" className="text-[11px]">
                                  已上线
                                </Badge>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-wrap items-center gap-1.5 max-w-[180px]">
                              <Badge variant="outline">
                                {HOME_CARD_TYPE_LABELS[card.type] ?? card.type}
                              </Badge>
                              {card.type === 'kr' &&
                              (card.data?.side === 'left' || card.data?.side === 'right') ? (
                                <Badge variant="secondary">
                                  {KR_SIDE_LABELS[card.data.side]}
                                </Badge>
                              ) : null}
                              {card.type === 'kr'
                                ? (() => {
                                    const cardColor = extractKrColor(card.data?.color)
                                    return (
                                      <>
                                        {cardColor.background ? (
                                          <span
                                            className="inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground"
                                            title={`首页背景色 ${cardColor.background}`}
                                          >
                                            <span
                                              className="size-3 rounded-full border border-black/15 shrink-0"
                                              style={{ backgroundColor: cardColor.background }}
                                            />
                                            背景 {cardColor.background}
                                          </span>
                                        ) : null}
                                        {cardColor.text ? (
                                          <span
                                            className="inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground"
                                            title={`文字颜色 ${cardColor.text}`}
                                          >
                                            <span
                                              className="size-3 rounded-full border border-black/15 shrink-0"
                                              style={{ backgroundColor: cardColor.text }}
                                            />
                                            文字 {cardColor.text}
                                          </span>
                                        ) : null}
                                      </>
                                    )
                                  })()
                                : null}
                            </div>
                          </TableCell>
                          <TableCell className="max-w-md">
                            {card.type === 'readRank' ? (
                              <div className="space-y-2">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-medium inline-flex items-center gap-1.5">
                                    <Trophy className="size-3.5 text-amber-600" />
                                    {title}
                                  </span>
                                  {desc ? (
                                    <span className="text-xs text-muted-foreground">{desc}</span>
                                  ) : null}
                                  <Badge variant="secondary" className="text-[11px]">
                                    {readRankEntries.length > 0
                                      ? `${readRankEntries.length} 人上榜`
                                      : '暂无上榜'}
                                  </Badge>
                                </div>

                                {readRankEntries.length > 0 ? (
                                  <div className="space-y-1 rounded-md border bg-muted/30 p-2">
                                    {readRankEntries.slice(0, 5).map((entry, idx) => {
                                      const name = entry.user?.username || `用户 #${entry.uid}`
                                      return (
                                        <div
                                          key={`${entry.uid}-${idx}`}
                                          className="flex items-center justify-between gap-2 text-xs"
                                        >
                                          <div className="flex items-center gap-2 min-w-0">
                                            <span
                                              className={
                                                entry.score <= 3
                                                  ? 'w-5 text-center font-semibold text-amber-700 tabular-nums'
                                                  : 'w-5 text-center text-muted-foreground tabular-nums'
                                              }
                                            >
                                              #{entry.score}
                                            </span>
                                            <div className="size-5 shrink-0 overflow-hidden rounded-full bg-secondary flex items-center justify-center text-[10px]">
                                              {entry.user?.avatar ? (
                                                <img
                                                  src={entry.user.avatar}
                                                  alt={name}
                                                  className="size-full object-cover"
                                                />
                                              ) : (
                                                name.slice(0, 1)
                                              )}
                                            </div>
                                            <span className="truncate font-medium text-foreground">
                                              {name}
                                            </span>
                                          </div>
                                          <div className="shrink-0 text-muted-foreground tabular-nums">
                                            <span className="font-medium text-foreground">
                                              {entry.count}
                                            </span>{' '}
                                            首
                                            {entry.minute > 0 ? (
                                              <span className="ml-1.5 text-[11px]">
                                                ({entry.minute} 分钟)
                                              </span>
                                            ) : null}
                                          </div>
                                        </div>
                                      )
                                    })}
                                    {readRankEntries.length > 5 ? (
                                      <button
                                        type="button"
                                        onClick={() => openPreviewFor(card._id)}
                                        className="w-full pt-1 text-center text-[11px] text-primary hover:underline cursor-pointer"
                                      >
                                        还有 {readRankEntries.length - 5} 位上榜用户，点击预览全部
                                      </button>
                                    ) : null}
                                  </div>
                                ) : null}
                              </div>
                            ) : (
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
                                    {card.type === 'kr' && poetryTitle ? (
                                      <span className="text-foreground/80 font-normal">
                                        {' '}
                                        · 《{poetryTitle}》
                                      </span>
                                    ) : null}
                                    {card.type === 'hotPost' && hotPostAuthor?.username ? (
                                      <span className="text-muted-foreground font-normal">
                                        {' '}
                                        · {hotPostAuthor.username}
                                      </span>
                                    ) : card.data?.author ? (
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
                                  {hotPostPoetry?.title ? (
                                    <div className="text-[11px] text-muted-foreground mt-0.5 truncate">
                                      关联诗词：《{hotPostPoetry.title}》
                                      {hotPostPoetry.author ? ` · ${hotPostPoetry.author}` : ''}
                                    </div>
                                  ) : null}
                                </div>
                              </div>
                            )}
                          </TableCell>
                          <TableCell>
                            <Switch
                              checked={card.status === 1}
                              disabled={isPending}
                              onCheckedChange={(checked) => handleToggleCard(card, checked)}
                            />
                          </TableCell>
                          <TableCell className="text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <Button
                                variant={isPreviewSelected ? 'secondary' : 'ghost'}
                                size="icon"
                                onClick={() => openPreviewFor(card._id)}
                                title="在 iOS 预览面板查看"
                              >
                                <Eye className="size-4" />
                              </Button>
                              {card.type === 'kr' ? (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => openEditKrDialog(card)}
                                  disabled={isPending}
                                  title="编辑五时一刻卡片"
                                >
                                  <Pencil className="size-4" />
                                </Button>
                              ) : null}
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleDeleteCard(card)}
                                disabled={isPending}
                                title="删除卡片"
                              >
                                <Trash2 className="size-4 text-destructive" />
                              </Button>
                            </div>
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
                  const sp = new URLSearchParams({ page: String(p) })
                  if (filters.type) sp.set('type', filters.type)
                  if (filters.visibility && filters.visibility !== 'all') {
                    sp.set('visibility', filters.visibility)
                  }
                  if (filters.search) sp.set('search', filters.search)
                  return `/home-cards?${sp.toString()}`
                }}
              />
            </CardContent>
          </Card>
        </div>

        {/* Sticky Right-Side iOS Preview Panel (xl+ desktop) */}
        {previewOpen ? (
          <aside className="hidden xl:block sticky top-6">
            <Card>
              <CardContent className="pt-5">{previewPanelBody}</CardContent>
            </Card>
          </aside>
        ) : null}
      </div>

      {/* Mobile / Narrow Screen iOS Preview Modal (< xl) */}
      <Dialog
        open={previewOpen && isCompactViewport}
        onOpenChange={(open) => {
          if (!open) setPreviewOpen(false)
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>iOS 卡片效果预览</DialogTitle>
            <DialogDescription>模拟 iOS 端「今日」首页卡片与背景色过渡</DialogDescription>
          </DialogHeader>
          {previewPanelBody}
        </DialogContent>
      </Dialog>

      {/* Create / Edit Kr Card Dialog (with Live iOS Preview) */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-5xl">
          <DialogHeader>
            <DialogTitle>
              {form.cardId === null ? '新建五时一刻卡片' : '编辑五时一刻卡片'}
            </DialogTitle>
            <DialogDescription>
              选择未来日期即可定时排期（朝 05:15 / 夕 17:15 自动上线），或勾选「立即发布」立刻展示在首页。
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-6 py-2 lg:grid-cols-[minmax(0,1fr)_328px] items-start">
            <div className="grid gap-4">
              {dialogError ? <Alert variant="destructive">{dialogError}</Alert> : null}

              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label>时段 (mode)</Label>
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
                  <Label htmlFor="kr-date">发布日期 (dateid)</Label>
                  <Input
                    id="kr-date"
                    type="date"
                    disabled={form.publishImmediately}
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

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/35 px-3 py-2 text-xs">
                <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                  <Clock className="size-3.5" />
                  {scheduledPublishLabel}
                </span>
                <div className="flex items-center gap-2">
                  <Switch
                    id="kr-publish-now"
                    checked={form.publishImmediately}
                    onCheckedChange={(checked) =>
                      setForm((f) => ({ ...f, publishImmediately: checked }))
                    }
                  />
                  <Label htmlFor="kr-publish-now" className="text-xs cursor-pointer">
                    立即发布（使用当前时间）
                  </Label>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="kr-title">诗词标题（用于关联诗词库）</Label>
                  <Input
                    id="kr-title"
                    placeholder="例如：静夜思"
                    value={form.poetryTitle}
                    onChange={(e) => setForm((f) => ({ ...f, poetryTitle: e.target.value }))}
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
                <Label htmlFor="kr-desc">副标题 / 农历节气（可选，留空按发布日期自动生成）</Label>
                <Input
                  id="kr-desc"
                  placeholder="留空自动计算，例如：丙午年十一月初六"
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                />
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
                <Label htmlFor="kr-color-bg">首页背景色（可选，留空使用 App 默认主题背景）</Label>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="color"
                    aria-label="选择首页背景色"
                    value={
                      HEX_COLOR_REGEX.test(form.color.background.trim())
                        ? form.color.background.trim().startsWith('#')
                          ? form.color.background.trim()
                          : `#${form.color.background.trim()}`
                        : '#EEE6D4'
                    }
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        color: { ...f.color, background: e.target.value.toUpperCase() },
                      }))
                    }
                    className="h-9 w-11 cursor-pointer rounded-md border border-input bg-card p-1"
                  />
                  <Input
                    id="kr-color-bg"
                    placeholder="例如：#EEE6D4（留空为默认）"
                    value={form.color.background}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        color: { ...f.color, background: e.target.value },
                      }))
                    }
                    className="w-48 font-mono"
                  />
                  {form.color.background ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setForm((f) => ({ ...f, color: { ...f.color, background: '' } }))
                      }
                    >
                      清除（使用默认）
                    </Button>
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  <span className="text-xs text-muted-foreground mr-1">常用背景色：</span>
                  {PRESET_BACKGROUND_COLORS.map((preset) => (
                    <button
                      key={preset.hex}
                      type="button"
                      onClick={() =>
                        setForm((f) => ({
                          ...f,
                          color: { ...f.color, background: preset.hex },
                        }))
                      }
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
                <Label htmlFor="kr-color-text">
                  诗句与作者文字色（可选，留空使用 App 默认文字色）
                </Label>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="color"
                    aria-label="选择文字颜色"
                    value={
                      HEX_COLOR_REGEX.test(form.color.text.trim())
                        ? form.color.text.trim().startsWith('#')
                          ? form.color.text.trim()
                          : `#${form.color.text.trim()}`
                        : '#242424'
                    }
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        color: { ...f.color, text: e.target.value.toUpperCase() },
                      }))
                    }
                    className="h-9 w-11 cursor-pointer rounded-md border border-input bg-card p-1"
                  />
                  <Input
                    id="kr-color-text"
                    placeholder="例如：#FFFFFF（留空为默认）"
                    value={form.color.text}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        color: { ...f.color, text: e.target.value },
                      }))
                    }
                    className="w-48 font-mono"
                  />
                  {form.color.text ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setForm((f) => ({ ...f, color: { ...f.color, text: '' } }))}
                    >
                      清除（使用默认）
                    </Button>
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  <span className="text-xs text-muted-foreground mr-1">常用文字色：</span>
                  {PRESET_TEXT_COLORS.map((preset) => (
                    <button
                      key={preset.hex}
                      type="button"
                      onClick={() =>
                        setForm((f) => ({ ...f, color: { ...f.color, text: preset.hex } }))
                      }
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

              {form.cardId !== null ? (
                <div className="flex items-center justify-between rounded-lg border px-3 py-2">
                  <Label htmlFor="kr-status" className="cursor-pointer">
                    启用该卡片
                  </Label>
                  <Switch
                    id="kr-status"
                    checked={form.status === 1}
                    onCheckedChange={(checked) =>
                      setForm((f) => ({ ...f, status: checked ? 1 : 0 }))
                    }
                  />
                </div>
              ) : null}
            </div>

            {/* Live iOS Preview inside Dialog */}
            <div className="flex flex-col items-center gap-2 rounded-xl border bg-muted/30 p-3">
              <p className="text-xs font-medium text-muted-foreground">iOS 实时预览</p>
              <IosPhonePreview card={liveFormPreviewCard} />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              取消
            </Button>
            <Button onClick={handleSaveKrCard} disabled={isPending || uploading}>
              {isPending ? <Loader2 className="size-4 animate-spin" /> : null}
              保存卡片
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
