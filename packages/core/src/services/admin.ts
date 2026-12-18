import mongoose, { type QueryFilter } from 'mongoose'
import {
  COMMENT_STATUS,
  computeKrPublishAt,
  extractKrColor,
  getTodayDateId,
  HOME_CARD_STATUS,
  normalizeHexColor,
  POETRY_MODIFY_STATUS,
  POST_STATUS,
  USER_ROLE,
  USER_STATUS,
  type AdminDashboardStats,
  type AdminSessionUser,
  type CommentDTO,
  type HomeCardDTO,
  type KrColor,
  type KrSide,
  type PaginatedResult,
  type PoetryDTO,
  type PoetryModifyDTO,
  type PostDTO,
  type UserActivitySummaryDTO,
  type UserAdminDTO,
} from '@swing/shared'
import { connectDB } from '../db'
import {
  Comment,
  HomeCard,
  Poetry,
  PoetryFavorite,
  PoetryModify,
  Post,
  Publisher,
  User,
  UserReadHistory,
  type HomeCard as HomeCardDoc,
  type Poetry as PoetryDoc,
  type PoetryModify as PoetryModifyDoc,
  type Post as PostDoc,
  type User as UserDocType,
} from '../models'
import * as HomeService from './home'
import Utils from '../utils/utils'

function toIso(value: Date | string | number | null | undefined): string | null {
  if (!value) return null
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function clampPagination(page = 1, pageSize = 20) {
  const safePage = Math.max(1, Math.floor(Number(page) || 1))
  const safePageSize = Math.min(100, Math.max(1, Math.floor(Number(pageSize) || 20)))
  return { page: safePage, pageSize: safePageSize, skip: (safePage - 1) * safePageSize }
}

function makePage<T>(items: T[], total: number, page: number, pageSize: number): PaginatedResult<T> {
  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  }
}

/* -------------------------------------------------------------------------- */
/*                                 Admin Auth                                 */
/* -------------------------------------------------------------------------- */

/**
 * Verify a plaintext password against a `User` document.
 *
 * The Swing mobile client pre-hashes passwords with lowercase MD5 before sending
 * them to `/api/auth/signin` and `/api/auth/save-user-info`, so existing accounts
 * store `HMAC-SHA1(salt, md5(password))`. Checking both `md5(password)` and the
 * raw value supports both client-created accounts and server-seeded accounts.
 */
export function verifyUserPassword(
  user: Pick<{ authenticate(password?: string): boolean }, 'authenticate'>,
  password: string
): boolean {
  if (!password) return false
  return user.authenticate(Utils.md5(password)) || user.authenticate(password)
}

export async function authenticateAdmin(
  identifier: string,
  password: string
): Promise<AdminSessionUser | null> {
  await connectDB()
  const trimmed = identifier.trim()
  if (!trimmed || !password) return null

  const user = await User.findOne({
    $or: [{ email: trimmed }, { username: trimmed }],
  }).exec()

  if (!user) return null
  if (user.role !== USER_ROLE.ADMIN) return null
  if (user.status !== USER_STATUS.ACTIVE) return null
  if (!verifyUserPassword(user, password)) return null

  user.last_login_at = new Date()
  await user.save()

  return {
    id: user.id,
    username: user.username,
    email: user.email,
    avatar: user.avatar,
    role: user.role,
  }
}

export async function findAdminById(uid: number): Promise<AdminSessionUser | null> {
  await connectDB()
  const user = await User.findOne({ id: Number(uid) }).exec()
  if (!user) return null
  if (user.role !== USER_ROLE.ADMIN || user.status !== USER_STATUS.ACTIVE) return null
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    avatar: user.avatar,
    role: user.role,
  }
}

/* -------------------------------------------------------------------------- */
/*                                  Dashboard                                 */
/* -------------------------------------------------------------------------- */

export interface AdminDashboardOverview {
  stats: AdminDashboardStats
  pendingModifies: PoetryModifyDTO[]
  recentPosts: PostDTO[]
  scheduledCards: HomeCardDTO[]
  recentCards: HomeCardDTO[]
}

export async function getDashboardOverview(): Promise<AdminDashboardOverview> {
  await connectDB()
  const now = new Date()

  const [
    totalUsers,
    adminUsers,
    totalPoetry,
    totalPosts,
    publishedPosts,
    pendingModifiesCount,
    scheduledHomeCards,
    onlineHomeCards,
    pendingModifiesRes,
    recentPostsRes,
    scheduledCardsRes,
    recentCardsRes,
  ] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ role: USER_ROLE.ADMIN }),
    Poetry.countDocuments(),
    Post.countDocuments(),
    Post.countDocuments({ status: POST_STATUS.PUBLISHED }),
    PoetryModify.countDocuments({ status: POETRY_MODIFY_STATUS.PENDING }),
    HomeCard.countDocuments({ status: HOME_CARD_STATUS.ONLINE, publishAt: { $gt: now } }),
    HomeCard.countDocuments({ status: HOME_CARD_STATUS.ONLINE, publishAt: { $lte: now } }),
    listPoetryModifies({ page: 1, pageSize: 5, status: POETRY_MODIFY_STATUS.PENDING }),
    listPosts({ page: 1, pageSize: 5 }),
    listHomeCards({ page: 1, pageSize: 5, visibility: 'scheduled' }),
    listHomeCards({ page: 1, pageSize: 5, visibility: 'live' }),
  ])

  return {
    stats: {
      totalUsers,
      adminUsers,
      totalPoetry,
      totalPosts,
      publishedPosts,
      pendingModifies: pendingModifiesCount,
      scheduledHomeCards,
      onlineHomeCards,
    },
    pendingModifies: pendingModifiesRes.items,
    recentPosts: recentPostsRes.items,
    scheduledCards: scheduledCardsRes.items,
    recentCards: recentCardsRes.items,
  }
}

/* -------------------------------------------------------------------------- */
/*                           Home Cards (Unified)                             */
/* -------------------------------------------------------------------------- */

function normalizeKrSide(value?: string): KrSide {
  return value === 'left' ? 'left' : 'right'
}

function mapHomeCard(doc: HomeCardDoc & { _id: unknown }): HomeCardDTO {
  const publishDate = doc.publishAt
    ? new Date(doc.publishAt)
    : doc.createAt
      ? new Date(doc.createAt)
      : new Date()
  return {
    _id: String(doc._id),
    type: doc.type ?? 'kr',
    data: (doc.data ? JSON.parse(JSON.stringify(doc.data)) : {}) as Record<string, unknown>,
    status: doc.status ?? HOME_CARD_STATUS.ONLINE,
    publishAt: publishDate.toISOString(),
    publishAtMs: publishDate.getTime(),
    createAt: toIso(doc.createAt),
    updateAt: toIso(doc.updateAt),
  }
}

export type HomeCardVisibility = 'all' | 'live' | 'scheduled' | 'offline'

export async function listHomeCards(options: {
  page?: number
  pageSize?: number
  type?: string
  visibility?: HomeCardVisibility
  search?: string
} = {}): Promise<PaginatedResult<HomeCardDTO>> {
  await connectDB()
  const { page, pageSize, skip } = clampPagination(options.page, options.pageSize)
  const filter: QueryFilter<HomeCardDoc> = {}
  const now = new Date()

  if (options.type && ['kr', 'readRank', 'hotPost'].includes(options.type)) {
    filter.type = options.type
  }

  if (options.visibility === 'live') {
    filter.status = HOME_CARD_STATUS.ONLINE
    filter.publishAt = { $lte: now }
  } else if (options.visibility === 'scheduled') {
    filter.status = HOME_CARD_STATUS.ONLINE
    filter.publishAt = { $gt: now }
  } else if (options.visibility === 'offline') {
    filter.status = HOME_CARD_STATUS.OFFLINE
  }

  if (options.search?.trim()) {
    const regex = new RegExp(escapeRegex(options.search.trim()), 'i')
    filter.$or = [
      { 'data.title': regex },
      { 'data.poetryTitle': regex },
      { 'data.author': regex },
      { 'data.description': regex },
      { 'data.content': regex },
    ]
  }

  const sortOrder: Record<string, 1 | -1> =
    options.visibility === 'scheduled'
      ? { publishAt: 1, _id: 1 }
      : { publishAt: -1, _id: -1 }

  const [docs, total] = await Promise.all([
    HomeCard.find(filter).sort(sortOrder).skip(skip).limit(pageSize).lean().exec(),
    HomeCard.countDocuments(filter),
  ])

  const mapped = docs.map((doc) => mapHomeCard(doc as HomeCardDoc & { _id: unknown }))

  // Enrich `hotPost` cards with author & linked poetry, and enrich historical `kr`
  // cards missing `poetryTitle` with their linked poetry title so editing works seamlessly.
  const hotPostCards = mapped.filter((card) => card.type === 'hotPost')
  const krCardsMissingTitle = mapped.filter(
    (card) =>
      card.type === 'kr' &&
      !card.data?.poetryTitle &&
      typeof card.data?.id === 'string' &&
      mongoose.isValidObjectId(card.data.id)
  )

  const postIds = hotPostCards
    .map((c) => Number(c.data?.id))
    .filter((n) => Number.isFinite(n) && n > 0)
  const uids = new Set<number>()
  const pids = new Set<string>()

  for (const c of hotPostCards) {
    const uid = Number(c.data?.uid)
    if (Number.isFinite(uid) && uid > 0) uids.add(uid)
    if (typeof c.data?.pid === 'string' && mongoose.isValidObjectId(c.data.pid)) {
      pids.add(c.data.pid)
    }
  }
  for (const c of krCardsMissingTitle) {
    if (typeof c.data?.id === 'string') {
      pids.add(c.data.id)
    }
  }

  if (postIds.length > 0 || uids.size > 0 || pids.size > 0) {
    const [posts, users, publishers, poetries] = await Promise.all([
      postIds.length > 0
        ? Post.find({ id: { $in: postIds } }).select('id from uid').lean().exec()
        : Promise.resolve([]),
      uids.size > 0
        ? User.find({ id: { $in: [...uids] } }).select('id username avatar').lean().exec()
        : Promise.resolve([]),
      uids.size > 0
        ? Publisher.find({ id: { $in: [...uids] } }).select('id username avatar').lean().exec()
        : Promise.resolve([]),
      pids.size > 0
        ? Poetry.find({ _id: { $in: [...pids] } })
            .select('_id title author dynasty paragraphs')
            .lean()
            .exec()
        : Promise.resolve([]),
    ])

    const postMap = new Map(posts.map((p) => [p.id, p]))
    const userMap = new Map(users.map((u) => [u.id, u]))
    const pubMap = new Map(publishers.map((p) => [p.id, p]))
    const poetryMap = new Map(poetries.map((p) => [String(p._id), p]))

    for (const card of hotPostCards) {
      const postId = Number(card.data?.id)
      const uid = Number(card.data?.uid)
      const post = postMap.get(postId)
      const authorDoc =
        post?.from === 'publisher'
          ? pubMap.get(uid) ?? userMap.get(uid)
          : userMap.get(uid) ?? pubMap.get(uid)

      if (authorDoc && !card.data.author) {
        card.data.author = {
          id: authorDoc.id,
          username: authorDoc.username,
          avatar: authorDoc.avatar,
          type: post?.from === 'publisher' ? 'publisher' : 'user',
        }
      }

      if (typeof card.data?.pid === 'string' && !card.data.poetry) {
        const poetryDoc = poetryMap.get(card.data.pid)
        if (poetryDoc) {
          card.data.poetry = {
            _id: String(poetryDoc._id),
            title: poetryDoc.title ?? '',
            author: poetryDoc.author ?? '',
            dynasty: poetryDoc.dynasty ?? '',
            paragraphs: Array.isArray(poetryDoc.paragraphs) ? poetryDoc.paragraphs : [],
          }
        }
      }
    }

    for (const card of krCardsMissingTitle) {
      const poetryDoc = poetryMap.get(String(card.data.id))
      if (poetryDoc?.title) {
        card.data.poetryTitle = poetryDoc.title
      }
    }
  }

  return makePage(mapped, total, page, pageSize)
}

export async function createKrCardAdmin(input: {
  mode: string
  poetryTitle: string
  author: string
  content: string[]
  dateid: number
  publishImmediately?: boolean
  description?: string
  image?: string
  side?: KrSide
  color?: KrColor
  status?: number
}): Promise<HomeCardDTO> {
  await connectDB()

  const normalizedBg = normalizeHexColor(input.color?.background)
  if (normalizedBg === null) {
    throw new Error('背景色格式无效，请使用 6 位十六进制颜色值（如 #EEE6D4）')
  }
  const normalizedText = normalizeHexColor(input.color?.text)
  if (normalizedText === null) {
    throw new Error('文字颜色格式无效，请使用 6 位十六进制颜色值（如 #242424）')
  }
  const normalizedColor: KrColor | undefined =
    normalizedBg || normalizedText
      ? {
          ...(normalizedBg ? { background: normalizedBg } : {}),
          ...(normalizedText ? { text: normalizedText } : {}),
        }
      : undefined

  const poetryTitle = input.poetryTitle.trim()
  const author = input.author.trim()
  const poetry = await Poetry.findOne({ author, title: poetryTitle }).exec()
  if (!poetry) {
    throw new Error(`诗词库中未找到「${poetryTitle} · ${author}」，请确认标题与作者完全一致`)
  }

  const publishAt = input.publishImmediately
    ? new Date()
    : computeKrPublishAt(Number(input.dateid), input.mode)

  const created = await HomeService.createKr({
    mode: input.mode,
    title: poetryTitle,
    author,
    content: input.content.map((line) => line.trim()).filter(Boolean),
    pid: poetry._id,
    dateid: Number(input.dateid),
    publishAt,
    description: input.description?.trim() || undefined,
    image: input.image?.trim() || undefined,
    side: normalizeKrSide(input.side),
    color: normalizedColor,
    status: input.status ?? HOME_CARD_STATUS.ONLINE,
  })

  return mapHomeCard(created.toObject() as HomeCardDoc & { _id: unknown })
}

export async function updateKrCardAdmin(
  cardId: string,
  input: {
    mode?: string
    poetryTitle?: string
    author?: string
    content?: string[]
    dateid?: number
    publishImmediately?: boolean
    description?: string
    image?: string
    side?: KrSide
    color?: KrColor
    status?: number
  }
): Promise<HomeCardDTO | null> {
  await connectDB()
  if (!mongoose.isValidObjectId(cardId)) return null

  const doc = await HomeCard.findById(cardId).exec()
  if (!doc || doc.type !== 'kr') return null

  const nextData: Record<string, unknown> = { ...(doc.data ?? {}) }
  const nextMode = input.mode ?? String(nextData.mode || '朝')
  const nextAuthor = input.author !== undefined ? input.author.trim() : String(nextData.author || '')
  const nextPoetryTitle =
    input.poetryTitle !== undefined
      ? input.poetryTitle.trim()
      : String(nextData.poetryTitle || '')

  // Re-resolve poetry ObjectId if title/author were provided
  if (nextPoetryTitle && nextAuthor) {
    const poetry = await Poetry.findOne({ author: nextAuthor, title: nextPoetryTitle }).exec()
    if (!poetry) {
      throw new Error(
        `诗词库中未找到「${nextPoetryTitle} · ${nextAuthor}」，请确认标题与作者完全一致`
      )
    }
    nextData.id = poetry._id
    nextData.poetryTitle = nextPoetryTitle
  }

  nextData.mode = nextMode
  nextData.title = `五时一刻·${nextMode}`
  nextData.author = nextAuthor

  if (input.content !== undefined) {
    nextData.content = input.content.map((line) => line.trim()).filter(Boolean)
  }

  let nextPublishAt = doc.publishAt ? new Date(doc.publishAt) : new Date(doc.createAt ?? Date.now())
  if (input.publishImmediately) {
    nextPublishAt = new Date()
    nextData.dateid = getTodayDateId(8, nextPublishAt)
  } else if (input.dateid !== undefined) {
    nextData.dateid = Number(input.dateid)
    nextPublishAt = computeKrPublishAt(Number(input.dateid), nextMode)
  } else if (input.mode !== undefined && typeof nextData.dateid === 'number') {
    nextPublishAt = computeKrPublishAt(nextData.dateid, nextMode)
  }

  if (input.description !== undefined) {
    const trimmedDesc = input.description.trim()
    nextData.description = trimmedDesc || HomeService.buildLunarDescription(nextPublishAt)
  } else if (input.dateid !== undefined || input.publishImmediately) {
    nextData.description = HomeService.buildLunarDescription(nextPublishAt)
  }

  if (input.image !== undefined) {
    const trimmedImage = input.image.trim()
    if (trimmedImage) {
      nextData.image = trimmedImage
    } else {
      delete nextData.image
    }
  }

  if (input.side !== undefined) {
    nextData.side = normalizeKrSide(input.side)
  }

  if (input.color !== undefined) {
    const nextColor: KrColor = extractKrColor(nextData.color)
    if (input.color.background !== undefined) {
      const normalizedBg = normalizeHexColor(input.color.background)
      if (normalizedBg === null) {
        throw new Error('背景色格式无效，请使用 6 位十六进制颜色值（如 #EEE6D4）')
      }
      if (normalizedBg) {
        nextColor.background = normalizedBg
      } else {
        delete nextColor.background
      }
    }
    if (input.color.text !== undefined) {
      const normalizedText = normalizeHexColor(input.color.text)
      if (normalizedText === null) {
        throw new Error('文字颜色格式无效，请使用 6 位十六进制颜色值（如 #242424）')
      }
      if (normalizedText) {
        nextColor.text = normalizedText
      } else {
        delete nextColor.text
      }
    }
    if (nextColor.background || nextColor.text) {
      nextData.color = nextColor
    } else {
      delete nextData.color
    }
  }

  doc.data = nextData
  doc.markModified('data')
  doc.publishAt = nextPublishAt
  if (input.status !== undefined) {
    doc.status =
      input.status === HOME_CARD_STATUS.ONLINE
        ? HOME_CARD_STATUS.ONLINE
        : HOME_CARD_STATUS.OFFLINE
  }
  doc.updateAt = new Date()

  await doc.save()
  return mapHomeCard(doc.toObject() as HomeCardDoc & { _id: unknown })
}

export async function setHomeCardStatusAdmin(
  cardId: string,
  status: number
): Promise<HomeCardDTO | null> {
  await connectDB()
  if (!mongoose.isValidObjectId(cardId)) return null
  const doc = await HomeCard.findById(cardId).exec()
  if (!doc) return null
  doc.status = status === HOME_CARD_STATUS.ONLINE ? HOME_CARD_STATUS.ONLINE : HOME_CARD_STATUS.OFFLINE
  doc.updateAt = new Date()
  await doc.save()
  return mapHomeCard(doc.toObject() as HomeCardDoc & { _id: unknown })
}

export async function deleteHomeCardAdmin(cardId: string): Promise<boolean> {
  await connectDB()
  if (!mongoose.isValidObjectId(cardId)) return false
  const res = await HomeCard.deleteOne({ _id: cardId }).exec()
  return res.deletedCount > 0
}

/* -------------------------------------------------------------------------- */
/*                       Poetry Library & PoetryModify                        */
/* -------------------------------------------------------------------------- */

function mapPoetry(doc: PoetryDoc & { _id: unknown }): PoetryDTO {
  return {
    _id: String(doc._id),
    id: doc.id ?? String(doc._id),
    title: doc.title ?? '',
    paragraphs: Array.isArray(doc.paragraphs) ? doc.paragraphs : [],
    desc: doc.desc ?? '',
    author: doc.author ?? '',
    dynasty: doc.dynasty ?? '',
    tags: Array.isArray(doc.tags) ? doc.tags : [],
    translate: Array.isArray(doc.translate) ? doc.translate : [],
    annotate: Array.isArray(doc.annotate) ? doc.annotate : [],
    appreciation: Array.isArray(doc.appreciation) ? doc.appreciation : [],
    background: Array.isArray(doc.background) ? doc.background : [],
    status: doc.status ?? 1,
  }
}

export async function listPoetries(options: {
  page?: number
  pageSize?: number
  search?: string
  dynasty?: string
  status?: number
} = {}): Promise<PaginatedResult<PoetryDTO>> {
  await connectDB()
  const { page, pageSize, skip } = clampPagination(options.page, options.pageSize)
  const filter: QueryFilter<PoetryDoc> = {}

  if (options.dynasty?.trim()) {
    filter.dynasty = options.dynasty.trim()
  }
  if (options.status === 0 || options.status === 1) {
    filter.status = options.status
  }
  if (options.search?.trim()) {
    const regex = new RegExp(escapeRegex(options.search.trim()), 'i')
    filter.$or = [{ title: regex }, { author: regex }, { paragraphs: regex }]
  }

  const [docs, total] = await Promise.all([
    Poetry.find(filter).sort({ _id: -1 }).skip(skip).limit(pageSize).lean().exec(),
    Poetry.countDocuments(filter),
  ])

  return makePage(
    docs.map((doc) => mapPoetry(doc as PoetryDoc & { _id: unknown })),
    total,
    page,
    pageSize
  )
}

export async function updatePoetryAdmin(
  poetryId: string,
  patch: {
    title?: string
    author?: string
    dynasty?: string
    desc?: string
    paragraphs?: string[]
    tags?: string[]
    translate?: string[]
    annotate?: string[]
    appreciation?: string[]
    status?: number
  }
): Promise<PoetryDTO | null> {
  await connectDB()
  const doc = mongoose.isValidObjectId(poetryId)
    ? await Poetry.findById(poetryId).exec()
    : await Poetry.findOne({ id: poetryId }).exec()

  if (!doc) return null

  if (patch.title !== undefined) doc.title = patch.title.trim()
  if (patch.author !== undefined) doc.author = patch.author.trim()
  if (patch.dynasty !== undefined) doc.dynasty = patch.dynasty.trim()
  if (patch.desc !== undefined) doc.desc = patch.desc.trim()
  if (patch.paragraphs !== undefined) doc.paragraphs = patch.paragraphs
  if (patch.tags !== undefined) doc.tags = patch.tags
  if (patch.translate !== undefined) doc.translate = patch.translate
  if (patch.annotate !== undefined) doc.annotate = patch.annotate
  if (patch.appreciation !== undefined) doc.appreciation = patch.appreciation
  if (patch.status !== undefined) doc.status = Number(patch.status)

  await doc.save()
  return mapPoetry(doc.toObject() as PoetryDoc & { _id: unknown })
}

export async function listPoetryModifies(options: {
  page?: number
  pageSize?: number
  status?: string
  search?: string
} = {}): Promise<PaginatedResult<PoetryModifyDTO>> {
  await connectDB()
  const { page, pageSize, skip } = clampPagination(options.page, options.pageSize)
  const filter: QueryFilter<PoetryModifyDoc> = {}

  if (options.status && options.status !== 'all') {
    filter.status = options.status
  }
  if (options.search?.trim()) {
    const regex = new RegExp(escapeRegex(options.search.trim()), 'i')
    filter.$or = [{ content: regex }, { pid: regex }]
  }

  const [docs, total] = await Promise.all([
    PoetryModify.find(filter).sort({ id: -1 }).skip(skip).limit(pageSize).lean().exec(),
    PoetryModify.countDocuments(filter),
  ])

  const uids = new Set<number>()
  const pids = new Set<string>()
  for (const item of docs) {
    if (typeof item.uid === 'number') uids.add(item.uid)
    if (item.reply?.uid) uids.add(item.reply.uid)
    if (item.pid) pids.add(item.pid)
  }

  const validObjectIds = [...pids].filter((id) => mongoose.isValidObjectId(id))
  const [users, poetries] = await Promise.all([
    uids.size > 0
      ? User.find({ id: { $in: [...uids] } })
          .select('id username avatar')
          .lean()
          .exec()
      : Promise.resolve([]),
    validObjectIds.length > 0
      ? Poetry.find({ _id: { $in: validObjectIds } })
          .select('_id title author dynasty paragraphs desc translate annotate appreciation')
          .lean()
          .exec()
      : Promise.resolve([]),
  ])

  const userMap = new Map(users.map((u) => [u.id, u]))
  const poetryMap = new Map(poetries.map((p) => [String(p._id), p]))

  const items: PoetryModifyDTO[] = docs.map((item) => {
    const submitter = userMap.get(item.uid)
    const replyAuthor = item.reply?.uid ? userMap.get(item.reply.uid) : undefined
    const poetry = poetryMap.get(item.pid)

    return {
      _id: String(item._id),
      id: item.id,
      uid: item.uid,
      pid: item.pid,
      content: item.content ?? '',
      status: item.status ?? POETRY_MODIFY_STATUS.PENDING,
      date: item.date ?? 0,
      reply: item.reply
        ? {
            uid: item.reply.uid,
            content: item.reply.content ?? '',
            date: item.reply.date,
            status: item.reply.status,
            author: replyAuthor
              ? {
                  id: replyAuthor.id,
                  username: replyAuthor.username,
                  avatar: replyAuthor.avatar,
                }
              : undefined,
          }
        : null,
      createAt: toIso(item.createAt),
      updateAt: toIso(item.updateAt),
      submitter: submitter
        ? {
            id: submitter.id,
            username: submitter.username,
            avatar: submitter.avatar,
          }
        : null,
      poetry: poetry
        ? {
            _id: String(poetry._id),
            title: poetry.title ?? '',
            author: poetry.author ?? '',
            dynasty: poetry.dynasty ?? '',
            paragraphs: Array.isArray(poetry.paragraphs) ? poetry.paragraphs : [],
            desc: poetry.desc ?? '',
            translate: Array.isArray(poetry.translate) ? poetry.translate : [],
            annotate: Array.isArray(poetry.annotate) ? poetry.annotate : [],
            appreciation: Array.isArray(poetry.appreciation) ? poetry.appreciation : [],
          }
        : null,
    }
  })

  return makePage(items, total, page, pageSize)
}

export async function reviewPoetryModifyAdmin(input: {
  id: number
  adminUid: number
  status: string
  replyContent?: string
  poetryPatch?: {
    title?: string
    author?: string
    dynasty?: string
    paragraphs?: string[]
    desc?: string
  }
}): Promise<boolean> {
  await connectDB()
  const doc = await PoetryModify.findOne({ id: Number(input.id) }).exec()
  if (!doc) return false

  doc.status = input.status
  if (input.replyContent?.trim()) {
    doc.reply = {
      uid: input.adminUid,
      content: input.replyContent.trim(),
      date: Date.now(),
      status: 1,
    }
    doc.markModified('reply')
  }
  doc.updateAt = new Date()
  await doc.save()

  if (input.poetryPatch && doc.pid) {
    await updatePoetryAdmin(doc.pid, input.poetryPatch)
  }

  return true
}

/* -------------------------------------------------------------------------- */
/*                       Community: Posts & Comments                          */
/* -------------------------------------------------------------------------- */

export async function listPosts(options: {
  page?: number
  pageSize?: number
  search?: string
  status?: number
  from?: string
} = {}): Promise<PaginatedResult<PostDTO>> {
  await connectDB()
  const { page, pageSize, skip } = clampPagination(options.page, options.pageSize)
  const filter: QueryFilter<PostDoc> = {}

  if (options.status === 0 || options.status === 1) {
    filter.status = options.status
  }
  if (options.from === 'user' || options.from === 'publisher') {
    filter.from = options.from
  }
  if (options.search?.trim()) {
    const trimmed = options.search.trim()
    const num = Number(trimmed)
    const regex = new RegExp(escapeRegex(trimmed), 'i')
    filter.$or = Number.isInteger(num) ? [{ content: regex }, { id: num }, { uid: num }] : [{ content: regex }]
  }

  const [docs, total] = await Promise.all([
    Post.find(filter).sort({ date: -1, id: -1 }).skip(skip).limit(pageSize).lean().exec(),
    Post.countDocuments(filter),
  ])

  const uids = [...new Set(docs.map((d) => d.uid).filter((id) => typeof id === 'number'))]
  const [users, publishers] =
    uids.length > 0
      ? await Promise.all([
          User.find({ id: { $in: uids } }).select('id username avatar').lean().exec(),
          Publisher.find({ id: { $in: uids } }).select('id username avatar').lean().exec(),
        ])
      : [[], []]

  const userMap = new Map(users.map((u) => [u.id, u]))
  const pubMap = new Map(publishers.map((p) => [p.id, p]))

  const items: PostDTO[] = docs.map((d) => {
    const isPub = d.from === 'publisher'
    const found = isPub ? pubMap.get(d.uid) : userMap.get(d.uid)
    return {
      _id: String(d._id),
      id: d.id,
      uid: d.uid,
      pid: d.pid ?? '',
      from: d.from ?? 'user',
      content: d.content ?? '',
      images: Array.isArray(d.images) ? d.images : [],
      thumbnails: Array.isArray(d.thumbnails) ? d.thumbnails : [],
      status: d.status ?? POST_STATUS.PUBLISHED,
      date: d.date ?? 0,
      likesCount: Array.isArray(d.likes) ? d.likes.length : 0,
      commentsCount: Array.isArray(d.comments) ? d.comments.length : 0,
      viewCount: d.viewCount ?? 0,
      createAt: toIso(d.createAt),
      author: found
        ? {
            id: found.id,
            username: found.username,
            avatar: found.avatar,
            type: isPub ? 'publisher' : 'user',
          }
        : null,
    }
  })

  return makePage(items, total, page, pageSize)
}

export async function setPostStatusAdmin(id: number, status: number): Promise<boolean> {
  await connectDB()
  const doc = await Post.findOne({ id: Number(id) }).exec()
  if (!doc) return false
  doc.status = status === POST_STATUS.PUBLISHED ? POST_STATUS.PUBLISHED : POST_STATUS.HIDDEN
  doc.updateAt = new Date()
  await doc.save()
  return true
}

export async function listComments(options: {
  page?: number
  pageSize?: number
  search?: string
  status?: number
} = {}): Promise<PaginatedResult<CommentDTO>> {
  await connectDB()
  const { page, pageSize, skip } = clampPagination(options.page, options.pageSize)
  const filter: Record<string, unknown> = {}

  if (options.status === 0 || options.status === 1) {
    filter.status = options.status
  }
  if (options.search?.trim()) {
    const trimmed = options.search.trim()
    const regex = new RegExp(escapeRegex(trimmed), 'i')
    filter.$or = [{ content: regex }, { rid: regex }]
  }

  const [docs, total] = await Promise.all([
    Comment.find(filter).sort({ time: -1, id: -1 }).skip(skip).limit(pageSize).lean().exec(),
    Comment.countDocuments(filter),
  ])

  const uids = new Set<number>()
  for (const doc of docs) {
    if (typeof doc.uid === 'number') uids.add(doc.uid)
    if (Array.isArray(doc.reply)) {
      for (const r of doc.reply) {
        if (typeof r.uid === 'number') uids.add(r.uid)
      }
    }
  }

  const users =
    uids.size > 0
      ? await User.find({ id: { $in: [...uids] } }).select('id username avatar').lean().exec()
      : []
  const userMap = new Map(users.map((u) => [u.id, u]))

  const items: CommentDTO[] = docs.map((d) => {
    const author = userMap.get(d.uid)
    const replies = Array.isArray(d.reply)
      ? d.reply.map((r, index) => ({
          index,
          uid: r.uid,
          content: r.content ?? '',
          time: r.time ?? 0,
          reply: typeof r.reply === 'number' ? r.reply : 0,
          status: r.status ?? COMMENT_STATUS.PUBLISHED,
          authorName: userMap.get(r.uid)?.username,
        }))
      : []

    return {
      _id: String(d._id),
      id: d.id,
      uid: d.uid,
      rid: d.rid ?? '',
      type: d.type ?? 'post',
      content: d.content ?? '',
      status: d.status ?? COMMENT_STATUS.PUBLISHED,
      time: d.time ?? 0,
      createAt: toIso(d.createAt),
      author: author
        ? {
            id: author.id,
            username: author.username,
            avatar: author.avatar,
          }
        : null,
      replies,
    }
  })

  return makePage(items, total, page, pageSize)
}

export async function setCommentStatusAdmin(id: number, status: number): Promise<boolean> {
  await connectDB()
  const doc = await Comment.findOne({ id: Number(id) }).exec()
  if (!doc) return false
  doc.status =
    status === COMMENT_STATUS.PUBLISHED ? COMMENT_STATUS.PUBLISHED : COMMENT_STATUS.HIDDEN
  doc.updateAt = new Date()
  await doc.save()
  return true
}

export async function setCommentReplyStatusAdmin(
  commentId: number,
  replyIndex: number,
  status: number
): Promise<boolean> {
  await connectDB()
  const doc = await Comment.findOne({ id: Number(commentId) }).exec()
  if (!doc || !Array.isArray(doc.reply) || !doc.reply[replyIndex]) return false
  doc.reply[replyIndex].status =
    status === COMMENT_STATUS.PUBLISHED ? COMMENT_STATUS.PUBLISHED : COMMENT_STATUS.HIDDEN
  doc.markModified('reply')
  doc.updateAt = new Date()
  await doc.save()
  return true
}

/* -------------------------------------------------------------------------- */
/*                               User Management                              */
/* -------------------------------------------------------------------------- */

function mapUserAdmin(doc: UserDocType & { _id: unknown }): UserAdminDTO {
  return {
    _id: String(doc._id),
    id: doc.id,
    username: doc.username,
    signature: doc.signature ?? '',
    email: doc.email || undefined,
    mobile: doc.mobile || undefined,
    avatar: doc.avatar ?? '',
    level: doc.level ?? 1,
    role: doc.role ?? USER_ROLE.USER,
    status: doc.status ?? USER_STATUS.ACTIVE,
    sex: doc.sex ?? '',
    location: doc.location ?? '',
    from: doc.from || undefined,
    create_at: toIso(doc.create_at),
    last_login_at: toIso(doc.last_login_at),
  }
}

export async function listUsers(options: {
  page?: number
  pageSize?: number
  search?: string
  role?: number
  status?: number
} = {}): Promise<PaginatedResult<UserAdminDTO>> {
  await connectDB()
  const { page, pageSize, skip } = clampPagination(options.page, options.pageSize)
  const filter: QueryFilter<UserDocType> = {}

  if (options.role === USER_ROLE.USER || options.role === USER_ROLE.ADMIN) {
    filter.role = options.role
  }
  if (options.status === USER_STATUS.ACTIVE || options.status === USER_STATUS.DISABLED) {
    filter.status = options.status
  }
  if (options.search?.trim()) {
    const trimmed = options.search.trim()
    const num = Number(trimmed)
    const regex = new RegExp(escapeRegex(trimmed), 'i')
    filter.$or = Number.isInteger(num)
      ? [{ username: regex }, { email: regex }, { id: num }, { mobile: num }]
      : [{ username: regex }, { email: regex }]
  }

  const [docs, total] = await Promise.all([
    User.find(filter).sort({ id: -1 }).skip(skip).limit(pageSize).lean().exec(),
    User.countDocuments(filter),
  ])

  return makePage(
    docs.map((doc) => mapUserAdmin(doc as UserDocType & { _id: unknown })),
    total,
    page,
    pageSize
  )
}

export async function getUserDetailAdmin(
  id: number
): Promise<{ user: UserAdminDTO; activity: UserActivitySummaryDTO } | null> {
  await connectDB()
  const doc = await User.findOne({ id: Number(id) }).lean().exec()
  if (!doc) return null

  const uid = Number(id)
  const [postsCount, commentsCount, favoritesCount, readHistoryCount] = await Promise.all([
    Post.countDocuments({ uid, from: 'user' }),
    Comment.countDocuments({ uid }),
    PoetryFavorite.countDocuments({ uid }),
    UserReadHistory.countDocuments({ uid }),
  ])

  return {
    user: mapUserAdmin(doc as UserDocType & { _id: unknown }),
    activity: {
      postsCount,
      commentsCount,
      favoritesCount,
      readHistoryCount,
    },
  }
}

export function assertSafeAdminSelfUpdate(
  targetUid: number,
  actorAdminUid: number,
  patch: { role?: number; status?: number }
): void {
  if (targetUid === actorAdminUid) {
    if (patch.role !== undefined && patch.role !== USER_ROLE.ADMIN) {
      throw new Error('不能取消当前登录管理员自身的管理员权限')
    }
    if (patch.status !== undefined && patch.status !== USER_STATUS.ACTIVE) {
      throw new Error('不能禁用当前登录的管理员账号')
    }
  }
}

export async function updateUserAdmin(
  targetUid: number,
  actorAdminUid: number,
  patch: {
    role?: number
    status?: number
    level?: number
    signature?: string
  }
): Promise<UserAdminDTO | null> {
  assertSafeAdminSelfUpdate(targetUid, actorAdminUid, patch)
  await connectDB()

  const user = await User.findOne({ id: Number(targetUid) }).exec()
  if (!user) return null

  if (patch.role !== undefined) {
    user.role = patch.role === USER_ROLE.ADMIN ? USER_ROLE.ADMIN : USER_ROLE.USER
  }
  if (patch.status !== undefined) {
    user.status = patch.status === USER_STATUS.DISABLED ? USER_STATUS.DISABLED : USER_STATUS.ACTIVE
  }
  if (patch.level !== undefined && Number.isFinite(Number(patch.level))) {
    user.level = Math.max(1, Math.floor(Number(patch.level)))
  }
  if (patch.signature !== undefined) {
    user.signature = patch.signature.trim()
  }
  user.update_at = new Date()

  await user.save()
  return mapUserAdmin(user.toObject() as UserDocType & { _id: unknown })
}
