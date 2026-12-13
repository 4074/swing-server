import mongoose, { type QueryFilter } from 'mongoose'
import {
  COMMENT_STATUS,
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
  type HomeKrPreDTO,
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
  HomeKrPre,
  Poetry,
  PoetryFavorite,
  PoetryModify,
  Post,
  Publisher,
  User,
  UserReadHistory,
  type HomeCard as HomeCardDoc,
  type HomeKrPre as HomeKrPreDoc,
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
  upcomingKrPres: HomeKrPreDTO[]
  recentCards: HomeCardDTO[]
}

export async function getDashboardOverview(): Promise<AdminDashboardOverview> {
  await connectDB()

  const [
    totalUsers,
    adminUsers,
    totalPoetry,
    totalPosts,
    publishedPosts,
    pendingModifiesCount,
    scheduledKrPres,
    onlineHomeCards,
    pendingModifiesRes,
    recentPostsRes,
    upcomingKrPresRes,
    recentCardsRes,
  ] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ role: USER_ROLE.ADMIN }),
    Poetry.countDocuments(),
    Post.countDocuments(),
    Post.countDocuments({ status: POST_STATUS.PUBLISHED }),
    PoetryModify.countDocuments({ status: POETRY_MODIFY_STATUS.PENDING }),
    HomeKrPre.countDocuments({ status: HOME_CARD_STATUS.ONLINE }),
    HomeCard.countDocuments({ status: HOME_CARD_STATUS.ONLINE }),
    listPoetryModifies({ page: 1, pageSize: 5, status: POETRY_MODIFY_STATUS.PENDING }),
    listPosts({ page: 1, pageSize: 5 }),
    listHomeKrPres({ page: 1, pageSize: 5 }),
    listHomeCards({ page: 1, pageSize: 5 }),
  ])

  return {
    stats: {
      totalUsers,
      adminUsers,
      totalPoetry,
      totalPosts,
      publishedPosts,
      pendingModifies: pendingModifiesCount,
      scheduledKrPres,
      onlineHomeCards,
    },
    pendingModifies: pendingModifiesRes.items,
    recentPosts: recentPostsRes.items,
    upcomingKrPres: upcomingKrPresRes.items,
    recentCards: recentCardsRes.items,
  }
}

/* -------------------------------------------------------------------------- */
/*                         Home Cards & 五时一刻 (Kr)                          */
/* -------------------------------------------------------------------------- */

function normalizeKrSide(value?: string): KrSide {
  return value === 'left' ? 'left' : 'right'
}

function mapHomeKrPre(doc: HomeKrPreDoc & { _id: unknown }): HomeKrPreDTO {
  return {
    _id: String(doc._id),
    id: doc.id,
    mode: doc.mode ?? '朝',
    title: doc.title ?? '',
    author: doc.author ?? '',
    content: Array.isArray(doc.content) ? doc.content : [],
    dateid: doc.dateid,
    image: doc.image || undefined,
    side: normalizeKrSide(doc.side),
    color: doc.color || undefined,
    status: doc.status ?? HOME_CARD_STATUS.ONLINE,
    createAt: toIso(doc.createAt),
    updateAt: toIso(doc.updateAt),
  }
}

function mapHomeCard(doc: HomeCardDoc & { _id: unknown }): HomeCardDTO {
  return {
    _id: String(doc._id),
    id: doc.id,
    type: doc.type ?? 'kr',
    data: (doc.data ? JSON.parse(JSON.stringify(doc.data)) : {}) as Record<string, unknown>,
    status: doc.status ?? HOME_CARD_STATUS.ONLINE,
    createAt: toIso(doc.createAt),
    updateAt: toIso(doc.updateAt),
  }
}

export async function listHomeKrPres(options: {
  page?: number
  pageSize?: number
  mode?: string
  status?: number
  search?: string
} = {}): Promise<PaginatedResult<HomeKrPreDTO>> {
  await connectDB()
  const { page, pageSize, skip } = clampPagination(options.page, options.pageSize)
  const filter: QueryFilter<HomeKrPreDoc> = {}

  if (options.mode === '朝' || options.mode === '夕') {
    filter.mode = options.mode
  }
  if (options.status === 0 || options.status === 1) {
    filter.status = options.status
  }
  if (options.search?.trim()) {
    const regex = new RegExp(escapeRegex(options.search.trim()), 'i')
    filter.$or = [{ title: regex }, { author: regex }, { content: regex }]
  }

  const [docs, total] = await Promise.all([
    HomeKrPre.find(filter).sort({ id: -1 }).skip(skip).limit(pageSize).lean().exec(),
    HomeKrPre.countDocuments(filter),
  ])

  return makePage(
    docs.map((doc) => mapHomeKrPre(doc as HomeKrPreDoc & { _id: unknown })),
    total,
    page,
    pageSize
  )
}

export async function createHomeKrPreAdmin(input: {
  mode: string
  title: string
  author: string
  content: string[]
  dateid: number
  image?: string
  side?: KrSide
  color?: string
}): Promise<HomeKrPreDTO> {
  await connectDB()
  const normalizedColor = normalizeHexColor(input.color)
  if (normalizedColor === null) {
    throw new Error('背景色格式无效，请使用 6 位十六进制颜色值（如 #EEE6D4）')
  }
  const created = await HomeService.createKrPre({
    mode: input.mode,
    title: input.title.trim(),
    author: input.author.trim(),
    content: input.content.map((line) => line.trim()).filter(Boolean),
    dateid: Number(input.dateid),
    image: input.image?.trim() || undefined,
    side: normalizeKrSide(input.side),
    color: normalizedColor,
  })
  return mapHomeKrPre(created.toObject() as HomeKrPreDoc & { _id: unknown })
}

export async function updateHomeKrPreAdmin(
  id: number,
  input: {
    mode?: string
    title?: string
    author?: string
    content?: string[]
    dateid?: number
    image?: string
    side?: KrSide
    color?: string
    status?: number
  }
): Promise<HomeKrPreDTO | null> {
  await connectDB()
  const doc = await HomeKrPre.findOne({ id: Number(id) }).exec()
  if (!doc) return null

  if (input.mode !== undefined) doc.mode = input.mode
  if (input.title !== undefined) doc.title = input.title.trim()
  if (input.author !== undefined) doc.author = input.author.trim()
  if (input.content !== undefined) {
    doc.content = input.content.map((line) => line.trim()).filter(Boolean)
  }
  if (input.dateid !== undefined) doc.dateid = Number(input.dateid)
  if (input.image !== undefined) doc.image = input.image.trim() || undefined
  if (input.side !== undefined) doc.side = normalizeKrSide(input.side)
  if (input.color !== undefined) {
    const normalizedColor = normalizeHexColor(input.color)
    if (normalizedColor === null) {
      throw new Error('背景色格式无效，请使用 6 位十六进制颜色值（如 #EEE6D4）')
    }
    doc.color = normalizedColor
  }
  if (input.status !== undefined) doc.status = Number(input.status)
  doc.updateAt = new Date()

  await doc.save()
  return mapHomeKrPre(doc.toObject() as HomeKrPreDoc & { _id: unknown })
}

export async function deleteHomeKrPreAdmin(id: number): Promise<boolean> {
  await connectDB()
  const res = await HomeKrPre.deleteOne({ id: Number(id) }).exec()
  return res.deletedCount > 0
}

export async function publishHomeKrPreAdmin(id: number): Promise<HomeCardDTO> {
  await connectDB()
  const pre = await HomeKrPre.findOne({ id: Number(id) }).exec()
  if (!pre) {
    throw new Error(`未找到排期卡片 #${id}`)
  }

  const poetry = await Poetry.findOne({
    author: pre.author,
    title: pre.title,
  }).exec()

  if (!poetry) {
    throw new Error(
      `诗词库中未找到「${pre.title} · ${pre.author}」，请确认标题与作者完全一致后再发布`
    )
  }

  const card = await HomeService.createKr({
    mode: pre.mode,
    author: pre.author,
    title: pre.title,
    content: pre.content,
    pid: poetry._id,
    image: pre.image,
    side: normalizeKrSide(pre.side),
    color: pre.color || undefined,
  })

  return mapHomeCard(card.toObject() as HomeCardDoc & { _id: unknown })
}

export async function listHomeCards(options: {
  page?: number
  pageSize?: number
  type?: string
  status?: number
} = {}): Promise<PaginatedResult<HomeCardDTO>> {
  await connectDB()
  const { page, pageSize, skip } = clampPagination(options.page, options.pageSize)
  const filter: QueryFilter<HomeCardDoc> = {}

  if (options.type && ['kr', 'readRank', 'hotPost'].includes(options.type)) {
    filter.type = options.type
  }
  if (options.status === 0 || options.status === 1) {
    filter.status = options.status
  }

  const [docs, total] = await Promise.all([
    HomeCard.find(filter).sort({ id: -1, _id: -1 }).skip(skip).limit(pageSize).lean().exec(),
    HomeCard.countDocuments(filter),
  ])

  return makePage(
    docs.map((doc) => mapHomeCard(doc as HomeCardDoc & { _id: unknown })),
    total,
    page,
    pageSize
  )
}

export async function setHomeCardStatusAdmin(
  id: number,
  status: number
): Promise<HomeCardDTO | null> {
  await connectDB()
  const doc = await HomeCard.findOne({ id: Number(id) }).exec()
  if (!doc) return null
  doc.status = status === HOME_CARD_STATUS.ONLINE ? HOME_CARD_STATUS.ONLINE : HOME_CARD_STATUS.OFFLINE
  doc.updateAt = new Date()
  await doc.save()
  return mapHomeCard(doc.toObject() as HomeCardDoc & { _id: unknown })
}

export async function deleteHomeCardAdmin(id: number): Promise<boolean> {
  await connectDB()
  const res = await HomeCard.deleteOne({ id: Number(id) }).exec()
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
