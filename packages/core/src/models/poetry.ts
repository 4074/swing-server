import { Schema, type Model } from 'mongoose'
import { autoIncrementPlugin } from './auto-increment'
import { defineModel } from './define'

/* -------------------------------------------------------------------------- */
/*                                   Poetry                                   */
/* -------------------------------------------------------------------------- */

export interface Poetry {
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

export type PoetryModel = Model<Poetry>

const poetrySchema = new Schema<Poetry>(
  {
    id: { type: String },
    title: { type: String, index: true },
    paragraphs: { type: [String] },
    desc: { type: String },
    author: { type: String, index: true },
    dynasty: { type: String },
    tags: { type: [String] },
    translate: { type: [String] },
    annotate: { type: [String] },
    appreciation: { type: [String] },
    background: { type: [String] },
    status: { type: Number, default: 1 },
  },
  { collection: 'poetrys' }
)

export const Poetry: PoetryModel = defineModel<Poetry, PoetryModel>('Poetry', poetrySchema)

/* -------------------------------------------------------------------------- */
/*                                PoetryAction                                */
/* -------------------------------------------------------------------------- */

export interface PoetryAction {
  id: number
  uid: number
  pid: string
  type: string
  like: boolean
  createAt: Date
}

export type PoetryActionModel = Model<PoetryAction>

const poetryActionSchema = new Schema<PoetryAction>(
  {
    id: { type: Number },
    uid: { type: Number, index: true },
    pid: { type: String, index: true },
    type: { type: String },
    like: { type: Boolean },
    createAt: { type: Date, default: Date.now },
  },
  { collection: 'poetry_actions' }
)

poetryActionSchema.plugin(autoIncrementPlugin, {
  model: 'PoetryAction',
  field: 'id',
  startAt: 1,
})

export const PoetryAction: PoetryActionModel = defineModel<PoetryAction, PoetryActionModel>(
  'PoetryAction',
  poetryActionSchema
)

/* -------------------------------------------------------------------------- */
/*                                 PoetryInfo                                 */
/* -------------------------------------------------------------------------- */

export interface PoetryLike {
  uid: number
  time: number
  username?: string
  avatar?: string
}

export interface PoetryComment {
  uid: number
  content: string
  time: number
  author?: {
    id: number
    username: string
    avatar: string
  }
}

export interface PoetryInfo {
  pid: string
  likes: PoetryLike[]
  comments: PoetryComment[]
}

export type PoetryInfoModel = Model<PoetryInfo>

const poetryInfoSchema = new Schema(
  {
    pid: { type: String, index: true },
    likes: { type: [Schema.Types.Mixed], default: [] },
    comments: { type: [Schema.Types.Mixed], default: [] },
  },
  { collection: 'poetry_infos' }
)

poetryInfoSchema.plugin(autoIncrementPlugin, {
  model: 'PoetryInfo',
  field: 'id',
  startAt: 1,
})

export const PoetryInfo: PoetryInfoModel = defineModel<PoetryInfo, PoetryInfoModel>(
  'PoetryInfo',
  poetryInfoSchema
)

/* -------------------------------------------------------------------------- */
/*                              PoetryFavorite                               */
/* -------------------------------------------------------------------------- */

export interface PoetryFavorite {
  id: number
  uid: number
  pids: string[]
  name: string
  description: string
  privacy: boolean
  followers: number[]
  status: number
  createAt: Date
  updateAt: Date
}

export interface PoetryFavoriteAuthor extends Omit<PoetryFavorite, 'createAt' | 'updateAt'> {
  author: {
    id: number
    username: string
    signature?: string
    avatar: string
  }
}

export type PoetryFavoriteModel = Model<PoetryFavorite>

const poetryFavoriteSchema = new Schema<PoetryFavorite>(
  {
    id: { type: Number },
    uid: { type: Number, index: true },
    pids: { type: [String] },
    name: { type: String },
    description: { type: String },
    privacy: { type: Boolean },
    followers: { type: [Number] },
    status: { type: Number, default: 1 },
    createAt: { type: Date, default: Date.now },
    updateAt: { type: Date, default: Date.now },
  },
  { collection: 'poetry_favorite' }
)

poetryFavoriteSchema.plugin(autoIncrementPlugin, {
  model: 'PoetryFavorite',
  field: 'id',
  startAt: 1,
})

export const PoetryFavorite: PoetryFavoriteModel = defineModel<
  PoetryFavorite,
  PoetryFavoriteModel
>('PoetryFavorite', poetryFavoriteSchema)

/* -------------------------------------------------------------------------- */
/*                               PoetryModify                                 */
/* -------------------------------------------------------------------------- */

export interface PoetryModifyReply {
  uid: number
  content: string
  date?: number
  status?: number
  author?: {
    id: number
    username: string
    avatar: string
    type: 'user'
  }
}

export interface PoetryModify {
  id: number
  uid: number
  pid: string
  content: string
  status: string
  date: number
  reply: PoetryModifyReply
  createAt: Date
  updateAt: Date
}

export type PoetryModifyModel = Model<PoetryModify>

const poetryModifySchema = new Schema<PoetryModify>(
  {
    id: { type: Number },
    uid: { type: Number, index: true },
    pid: { type: String, index: true },
    content: { type: String },
    status: { type: String, default: '待处理' },
    date: { type: Number, default: 0 },
    reply: { type: Object },
    createAt: { type: Date, default: Date.now },
    updateAt: { type: Date, default: Date.now },
  },
  { collection: 'poetry_modify' }
)

poetryModifySchema.plugin(autoIncrementPlugin, {
  model: 'PoetryModify',
  field: 'id',
  startAt: 1,
})

export const PoetryModify: PoetryModifyModel = defineModel<PoetryModify, PoetryModifyModel>(
  'PoetryModify',
  poetryModifySchema
)

/* -------------------------------------------------------------------------- */
/*                                   Author                                   */
/* -------------------------------------------------------------------------- */

export interface Author {
  name: string
  letter: string
  image: string
  dynasty: string
  desc: string
  poetry: string
  count: number
}

export type AuthorModel = Model<Author>

const authorSchema = new Schema<Author>(
  {
    name: { type: String, index: true },
    letter: { type: String },
    image: { type: String },
    dynasty: { type: String },
    desc: { type: String },
    poetry: { type: String },
    count: { type: Number },
  },
  { collection: 'authors' }
)

export const Author: AuthorModel = defineModel<Author, AuthorModel>('Author', authorSchema)

/* -------------------------------------------------------------------------- */
/*                                 AuthorLite                                 */
/* -------------------------------------------------------------------------- */

export interface AuthorLite {
  name: string
  name_simple: string
  letter: string
  dynasty: string
  desc: string
  sentence: string
  poetry: number
  create_at: Date
  update_at: Date
}

export type AuthorLiteModel = Model<AuthorLite>

const authorLiteSchema = new Schema<AuthorLite>(
  {
    name: { type: String, index: true },
    name_simple: { type: String },
    letter: { type: String },
    dynasty: { type: String },
    desc: { type: String },
    sentence: { type: String },
    poetry: { type: Number, default: 0 },
    create_at: { type: Date },
    update_at: { type: Date },
  },
  { collection: 'author_lite' }
)

export const AuthorLite: AuthorLiteModel = defineModel<AuthorLite, AuthorLiteModel>(
  'AuthorLite',
  authorLiteSchema
)

/* -------------------------------------------------------------------------- */
/*                                  Category                                  */
/* -------------------------------------------------------------------------- */

export interface Category {
  type: string
  title: string
  desc: string
}

export type CategoryModel = Model<Category>

const categorySchema = new Schema<Category>(
  {
    type: { type: String, index: true },
    title: { type: String },
    desc: { type: String },
  },
  { collection: 'category' }
)

export const Category: CategoryModel = defineModel<Category, CategoryModel>(
  'Category',
  categorySchema
)

/* -------------------------------------------------------------------------- */
/*                                 Collection                                 */
/* -------------------------------------------------------------------------- */

export interface CollectionGroup {
  title: string
  data: string[]
}

export interface Collection {
  type: string
  key: string
  title: string
  icon: string
  poetrys: CollectionGroup[]
  desc: string
  index: number
}

export type CollectionModel = Model<Collection>

const collectionSchema = new Schema(
  {
    type: { type: String, index: true },
    key: { type: String },
    title: { type: String },
    icon: { type: String, default: '' },
    poetrys: { type: [Schema.Types.Mixed], default: [] },
    desc: { type: String },
    index: { type: Number },
  },
  { collection: 'collections' }
)

export const Collection: CollectionModel = defineModel<Collection, CollectionModel>(
  'Collection',
  collectionSchema
)
