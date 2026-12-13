import type { KrSide } from '../constants'

export interface ApiEnvelope<T = unknown> {
  status: boolean
  message: string
  data: T
}

export interface PaginatedResult<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export interface AdminSessionUser {
  id: number
  username: string
  email?: string
  avatar: string
  role: number
}

export interface AdminDashboardStats {
  totalUsers: number
  adminUsers: number
  totalPoetry: number
  totalPosts: number
  publishedPosts: number
  pendingModifies: number
  scheduledKrPres: number
  onlineHomeCards: number
}

export interface HomeKrPreDTO {
  _id: string
  id: number
  mode: string
  title: string
  author: string
  content: string[]
  dateid: number
  image?: string
  side: KrSide
  color?: string
  status: number
  createAt: string | null
  updateAt: string | null
}

export interface HomeCardDTO {
  _id: string
  id: number
  type: string
  data: Record<string, unknown>
  status: number
  createAt: string | null
  updateAt: string | null
}

export interface PoetryDTO {
  _id: string
  id: string
  title: string
  paragraphs: string[]
  desc: string
  author: string
  dynasty: string
  tags: string[]
  translate: string[]
  annotate: string[]
  appreciation: string[]
  background: string[]
  status: number
}

export interface PoetryModifyReplyDTO {
  uid: number
  content: string
  date?: number
  status?: number
  author?: {
    id: number
    username: string
    avatar: string
  }
}

export interface PoetryModifyDTO {
  _id: string
  id: number
  uid: number
  pid: string
  content: string
  status: string
  date: number
  reply?: PoetryModifyReplyDTO | null
  createAt: string | null
  updateAt: string | null
  submitter?: {
    id: number
    username: string
    avatar: string
  } | null
  poetry?: {
    _id: string
    title: string
    author: string
    dynasty: string
    paragraphs: string[]
    desc: string
    translate: string[]
    annotate: string[]
    appreciation: string[]
  } | null
}

export interface PostDTO {
  _id: string
  id: number
  uid: number
  pid: string
  from: string
  content: string
  images: string[]
  thumbnails: string[]
  status: number
  date: number
  likesCount: number
  commentsCount: number
  viewCount: number
  createAt: string | null
  author?: {
    id: number
    username: string
    avatar: string
    type: 'user' | 'publisher'
  } | null
}

export interface CommentReplyDTO {
  index: number
  uid: number
  content: string
  time: number
  reply: number
  status: number
  authorName?: string
}

export interface CommentDTO {
  _id: string
  id: number
  uid: number
  rid: string
  type: string
  content: string
  status: number
  time: number
  createAt: string | null
  author?: {
    id: number
    username: string
    avatar: string
  } | null
  replies: CommentReplyDTO[]
}

export interface UserAdminDTO {
  _id: string
  id: number
  username: string
  signature: string
  email?: string
  mobile?: number
  avatar: string
  level: number
  role: number
  status: number
  sex: string
  location: string
  from?: string
  create_at: string | null
  last_login_at: string | null
}

export interface UserActivitySummaryDTO {
  postsCount: number
  commentsCount: number
  favoritesCount: number
  readHistoryCount: number
}
