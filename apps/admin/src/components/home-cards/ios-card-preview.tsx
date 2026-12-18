'use client'

import type { CSSProperties } from 'react'
import {
  extractKrColor,
  formatDateId,
  formatDateTime,
  type HomeCardDTO,
  type KrColor,
} from '@swing/shared'

export interface ReadRankEntry {
  uid: string | number
  score: number
  count: number
  minute: number
  user?: {
    id?: number
    username?: string
    avatar?: string
    type?: string
  }
}

export interface PreviewCardPayload {
  _id?: string
  type: 'kr' | 'readRank' | 'hotPost' | string
  publishAtMs?: number
  data: Record<string, unknown>
}

export function extractReadRankEntries(data: Record<string, unknown> | undefined): ReadRankEntry[] {
  if (!data || !Array.isArray(data.data)) return []
  return data.data
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item, idx) => {
      const rawUser =
        item.user && typeof item.user === 'object'
          ? (item.user as Record<string, unknown>)
          : undefined
      const rawUid = item.uid
      const userId = typeof rawUser?.id === 'number' ? rawUser.id : undefined
      const uid: string | number =
        typeof rawUid === 'string' || typeof rawUid === 'number'
          ? rawUid
          : (userId ?? idx + 1)

      return {
        uid,
        score: Number(item.score) || idx + 1,
        count: Number(item.count) || 0,
        minute: Number(item.minute) || 0,
        user: rawUser
          ? {
              id: userId,
              username: typeof rawUser.username === 'string' ? rawUser.username : undefined,
              avatar: typeof rawUser.avatar === 'string' ? rawUser.avatar : undefined,
              type: typeof rawUser.type === 'string' ? rawUser.type : undefined,
            }
          : undefined,
      }
    })
}

export function krDraftToPreviewCard(draft: {
  _id?: string | null
  mode: string
  author: string
  content: string[]
  dateid?: number | string
  description?: string
  image?: string
  side?: string
  color?: KrColor
}): PreviewCardPayload {
  const dateLabel = draft.dateid ? formatDateId(draft.dateid) : '预览日期'
  return {
    _id: draft._id ?? undefined,
    type: 'kr',
    data: {
      mode: draft.mode || '朝',
      title: `五时一刻·${draft.mode || '朝'}`,
      description: draft.description?.trim() || dateLabel,
      author: draft.author || '佚名',
      content: draft.content.length > 0 ? draft.content : ['请输入诗句预览效果'],
      image: draft.image || '',
      side: draft.side === 'left' ? 'left' : 'right',
      color: {
        background: draft.color?.background || '',
        text: draft.color?.text || '',
      },
    },
  }
}

export function homeCardDtoToPreview(card: HomeCardDTO): PreviewCardPayload {
  return {
    _id: card._id,
    type: card.type,
    publishAtMs: card.publishAtMs,
    data: card.data ?? {},
  }
}

function resolveHomeBgColor(card: PreviewCardPayload): string {
  if (card.type === 'kr') {
    const bg = extractKrColor(card.data?.color).background
    if (bg) return bg
  }
  // Matches iOS `Theme.color.background` light fallback (`#F4F4F4`)
  return '#F4F4F4'
}

function VerticalChars({
  text,
  className,
  style,
}: {
  text: string
  className?: string
  style?: CSSProperties
}) {
  return (
    <div className={className} style={style}>
      {Array.from(text).map((char, index) => (
        <span key={index} className="block text-center leading-[1.18]">
          {char}
        </span>
      ))}
    </div>
  )
}

function HomeCardKrPreview({ data }: { data: Record<string, unknown> }) {
  const title = String(data.title || '五时一刻·朝')
  const description = String(data.description || '')
  const author = String(data.author || '')
  const image = typeof data.image === 'string' ? data.image.trim() : ''
  const textColor = extractKrColor(data.color).text
  const hasImage = Boolean(image)
  const contentOnLeft = hasImage && data.side === 'left'
  const authorOnLeft = !hasImage || data.side === 'left'
  const rawContent = Array.isArray(data.content)
    ? data.content.map((line) => String(line)).filter(Boolean)
    : []

  // Mirror iOS `HomeCardKrView`:
  // - Without image: content on the right, author on the left.
  // - With image: both follow `side` (`left` or `right`), preserving right-to-left vertical reading order.
  const orderedColumns = contentOnLeft ? [...rawContent].reverse() : rawContent

  return (
    <div className="relative h-full w-full overflow-hidden rounded-[16px] bg-white shadow-[0_8px_24px_rgba(0,0,0,0.10)] select-none">
      {hasImage ? (
        <img
          src={image}
          alt={title}
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : null}

      {/* Top-left headerView (glass blur pill when hasImage, transparent otherwise) */}
      <div
        className={
          hasImage
            ? 'absolute left-3.5 top-3.5 max-w-[calc(100%-28px)] rounded-[14px] bg-white/65 px-3.5 py-2.5 backdrop-blur-md shadow-xs'
            : 'absolute left-3.5 top-3.5 max-w-[calc(100%-28px)] px-3.5 py-2.5'
        }
      >
        <div
          className={
            hasImage
              ? 'text-[15px] font-medium leading-tight text-stone-900'
              : 'text-[15px] font-medium leading-tight text-stone-600'
          }
        >
          {title}
        </div>
        {description ? (
          <div className="mt-1 text-[11px] leading-tight text-stone-500">{description}</div>
        ) : null}
      </div>

      {/* Vertical poetry columns (`contentLabels`) */}
      <div
        className={`absolute top-[96px] flex items-start gap-3.5 ${
          contentOnLeft ? 'left-7 flex-row' : 'right-7 flex-row-reverse'
        }`}
      >
        {orderedColumns.map((line, idx) => (
          <VerticalChars
            key={idx}
            text={line}
            className="font-kr text-[23px] text-stone-900 tracking-wide"
            style={textColor ? { color: textColor } : undefined}
          />
        ))}
      </div>

      {/* Vertical author + vertical divider (`authorLineLabel` + `authorLabel`) */}
      {author ? (
        <div
          className={`absolute bottom-6 flex flex-col items-center ${
            authorOnLeft ? 'left-7' : 'right-7'
          }`}
        >
          <div
            className="mb-2.5 flex flex-col items-center font-kr text-[15px] leading-[1.05] text-stone-800/55"
            style={textColor ? { color: textColor, opacity: 0.6 } : undefined}
          >
            <span>|</span>
            <span>|</span>
          </div>
          <VerticalChars
            text={author}
            className="font-kr text-[17px] text-stone-900"
            style={textColor ? { color: textColor } : undefined}
          />
        </div>
      ) : null}
    </div>
  )
}

function HomeCardReadRankPreview({ data }: { data: Record<string, unknown> }) {
  const title = String(data.title || '阅读排行')
  const description = String(data.description || '')
  const entries = extractReadRankEntries(data)

  const rankFontClass = (score: number) => {
    if (score === 1) return 'text-[19px] font-semibold text-[#D69E2E]'
    if (score === 2) return 'text-[17px] font-semibold text-[#D69E2E]'
    if (score === 3) return 'text-[15px] font-semibold text-[#D69E2E]'
    return 'text-[13px] text-stone-500'
  }

  return (
    <div className="flex h-full w-full flex-col overflow-hidden rounded-[16px] bg-white shadow-[0_8px_24px_rgba(0,0,0,0.08)]">
      <div className="px-5 pt-5 pb-3">
        <div className="text-[21px] font-semibold tracking-tight text-stone-900">{title}</div>
        {description ? (
          <div className="mt-1.5 text-[11px] text-stone-500">{description}</div>
        ) : null}
      </div>

      <div className="flex-1 overflow-y-auto px-5 pb-4">
        {entries.length === 0 ? (
          <div className="flex h-full items-center justify-center text-xs text-stone-400">
            本周暂无阅读排行数据
          </div>
        ) : (
          <div className="divide-y divide-stone-100">
            {entries.map((entry, idx) => {
              const name = entry.user?.username || `用户 #${entry.uid}`
              const avatar = entry.user?.avatar
              const prevScore = idx > 0 ? entries[idx - 1].score : 0
              const showEllipsis = idx > 0 && entry.score > prevScore + 1

              return (
                <div key={`${entry.uid}-${idx}`}>
                  {showEllipsis ? (
                    <div className="py-1.5 text-center text-lg tracking-widest text-stone-300">
                      ···
                    </div>
                  ) : null}
                  <div className="flex items-center gap-3 py-3">
                    <span className={`w-6 text-center tabular-nums ${rankFontClass(entry.score)}`}>
                      {entry.score}
                    </span>
                    <div className="size-8 shrink-0 overflow-hidden rounded-full bg-stone-100 flex items-center justify-center text-xs font-medium text-stone-600">
                      {avatar ? (
                        <img src={avatar} alt={name} className="size-full object-cover" />
                      ) : (
                        name.slice(0, 1)
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] text-stone-900">{name}</p>
                      {entry.minute > 0 ? (
                        <p className="text-[10px] text-stone-400">{entry.minute} 分钟</p>
                      ) : null}
                    </div>
                    <div className="shrink-0 text-right text-stone-500">
                      <span className="text-[14px] font-medium text-stone-700 tabular-nums">
                        {entry.count}
                      </span>
                      <span className="ml-0.5 text-[10px]">首</span>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

function HomeCardHotPostPreview({ data }: { data: Record<string, unknown> }) {
  const author =
    data.author && typeof data.author === 'object'
      ? (data.author as { username?: string; avatar?: string })
      : undefined
  const poetry =
    data.poetry && typeof data.poetry === 'object'
      ? (data.poetry as { title?: string; author?: string; paragraphs?: string[] })
      : undefined
  const content = String(data.content || '')
  const image = typeof data.image === 'string' ? data.image.trim() : ''
  const dateRaw = data.date as number | string | undefined
  const authorName = author?.username || (data.uid ? `用户 #${String(data.uid)}` : '诗友')

  return (
    <div className="flex h-full w-full flex-col overflow-hidden rounded-[16px] bg-white shadow-[0_8px_24px_rgba(0,0,0,0.08)]">
      <div className="px-5 pt-6 pb-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="size-7 shrink-0 overflow-hidden rounded-full bg-stone-100 flex items-center justify-center text-xs font-medium text-stone-600">
              {author?.avatar ? (
                <img src={author.avatar} alt={authorName} className="size-full object-cover" />
              ) : (
                authorName.slice(0, 1)
              )}
            </div>
            <span className="truncate text-[13px] font-medium text-stone-800">{authorName}</span>
          </div>
          <span className="shrink-0 text-[11px] text-stone-400">
            {dateRaw ? formatDateTime(dateRaw) : ''}
          </span>
        </div>

        {content ? (
          <p className="text-[14px] leading-relaxed text-stone-800 line-clamp-4 whitespace-pre-wrap">
            {content}
          </p>
        ) : null}
      </div>

      <div className="relative mt-2 flex-1 min-h-[200px] bg-stone-100 overflow-hidden">
        {image ? (
          <img src={image} alt="动态配图" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-xs text-stone-400">
            无动态配图
          </div>
        )}

        {poetry && poetry.title ? (
          <div className="absolute inset-x-0 bottom-0 bg-black/45 px-4 py-3 text-white backdrop-blur-md">
            <div className="text-[15px] font-medium leading-snug truncate">
              {poetry.title}
              {poetry.author ? (
                <span className="ml-1.5 text-xs font-normal text-white/80">{poetry.author}</span>
              ) : null}
            </div>
            {Array.isArray(poetry.paragraphs) && poetry.paragraphs.length > 0 ? (
              <p className="mt-1 text-[13px] leading-snug text-white/90 line-clamp-2 font-serif">
                {poetry.paragraphs.slice(0, 2).join(' ')}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  )
}

export function IosPhonePreview({
  card,
  className = '',
}: {
  card: PreviewCardPayload
  className?: string
}) {
  const bgColor = resolveHomeBgColor(card)

  return (
    <div className={`mx-auto w-[312px] ${className}`}>
      {/* iPhone Bezel */}
      <div className="rounded-[38px] border-[7px] border-stone-900 bg-stone-900 shadow-xl overflow-hidden">
        {/* Screen Viewport (smooth bg transition matching iOS HomeViewController) */}
        <div
          className="relative flex h-[590px] w-full flex-col transition-colors duration-350 ease-out"
          style={{ backgroundColor: bgColor }}
        >
          {/* iOS Status Bar */}
          <div className="flex items-center justify-between px-6 pt-3 pb-1 text-[11px] font-semibold text-stone-800">
            <span>9:41</span>
            <div className="h-4 w-20 rounded-full bg-stone-900" />
            <div className="flex items-center gap-1">
              <span className="inline-block h-2 w-3 rounded-[2px] border border-stone-800 bg-stone-800/80" />
            </div>
          </div>

          {/* Clear Navigation Bar (`今日`) */}
          <div className="flex h-10 items-center justify-center px-4">
            <span className="text-[16px] font-semibold tracking-wide text-stone-800">今日</span>
          </div>

          {/* Card Container (matching iOS `cardInset` + `cardSpace`) */}
          <div className="flex-1 px-6 pt-1 pb-5 min-h-0">
            {card.type === 'kr' ? (
              <HomeCardKrPreview data={card.data} />
            ) : card.type === 'readRank' ? (
              <HomeCardReadRankPreview data={card.data} />
            ) : card.type === 'hotPost' ? (
              <HomeCardHotPostPreview data={card.data} />
            ) : (
              <div className="flex h-full w-full items-center justify-center rounded-[16px] bg-white text-xs text-stone-400 shadow-sm">
                暂不支持预览该卡片类型（{card.type}）
              </div>
            )}
          </div>

          {/* iOS Home Indicator */}
          <div className="flex justify-center pb-2">
            <div className="h-1 w-28 rounded-full bg-stone-800/25" />
          </div>
        </div>
      </div>
    </div>
  )
}
