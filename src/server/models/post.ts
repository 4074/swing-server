import { Schema, type Model } from 'mongoose'
import { autoIncrementPlugin } from './auto-increment'
import { defineModel } from './define'

/* -------------------------------------------------------------------------- */
/*                                    Post                                    */
/* -------------------------------------------------------------------------- */

export interface PostLike {
  uid: number
  time: number
  username?: string
  avatar?: string
  id?: number
}

export interface ImageSize {
  w: number
  h: number
}

export interface Post {
  id: number
  uid: number
  pid: string
  from: string
  fromId: string
  link: string
  content: string
  thumbnails: string[]
  images: string[]
  imageSizes: ImageSize[]
  status: number
  date: number
  likes: PostLike[]
  comments: number[]
  viewCount: number
  local: boolean
  createAt: Date
  updateAt: Date
}

export type PostModel = Model<Post>

const postSchema = new Schema(
  {
    id: { type: Number },
    uid: { type: Number },
    pid: { type: String },
    from: { type: String, default: 'user' },
    fromId: { type: String },
    link: { type: String },
    content: { type: String },
    thumbnails: { type: [String] },
    images: { type: [String] },
    imageSizes: { type: [Schema.Types.Mixed] },
    status: { type: Number, default: 1 },
    date: { type: Number },
    likes: { type: [Schema.Types.Mixed], default: [] },
    comments: { type: [Number], default: [] },
    viewCount: { type: Number, default: 0 },
    local: { type: Boolean, default: false },
    createAt: { type: Date },
    updateAt: { type: Date },
  },
  { collection: 'posts' }
)

postSchema.plugin(autoIncrementPlugin, { model: 'Post', field: 'id', startAt: 1 })

export const Post: PostModel = defineModel<Post, PostModel>('Post', postSchema)

/* -------------------------------------------------------------------------- */
/*                                  Comment                                   */
/* -------------------------------------------------------------------------- */

export interface CommentReply {
  uid: number
  content: string
  time: number
  reply: number
  status: number
  author?: {
    id: number
    username: string
    avatar: string
  }
}

export interface Comment {
  id: number
  uid: number
  rid: string
  type: string
  content: string
  status: number
  time: number
  reply: CommentReply[]
  createAt: Date
  updateAt: Date
}

export type CommentModel = Model<Comment>

const commentSchema = new Schema(
  {
    id: { type: Number },
    uid: { type: Number },
    rid: { type: String },
    type: { type: String },
    content: { type: String },
    status: { type: Number, default: 1 },
    time: { type: Number },
    reply: { type: [Schema.Types.Mixed] },
    createAt: { type: Date },
    updateAt: { type: Date },
  },
  { collection: 'comments' }
)

commentSchema.plugin(autoIncrementPlugin, { model: 'Comment', field: 'id', startAt: 1 })

export const Comment: CommentModel = defineModel<Comment, CommentModel>(
  'Comment',
  commentSchema
)
