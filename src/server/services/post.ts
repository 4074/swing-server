import type { HydratedDocument, QueryFilter } from 'mongoose'
import {
  Comment,
  Post,
  Publisher,
  User,
  type CommentReply,
  type ImageSize,
  type PublisherLite,
  type UserDoc,
  type UserLite,
} from '@/server/models'
import Utils from '@/server/utils/utils'
import * as PoetryService from './poetry'

export type PostDoc = HydratedDocument<Post>
export type CommentDoc = HydratedDocument<Comment>

/** Post enriched with the author/poetry info the original appended on reads. */
export interface PostOutput extends Post {
  author?: UserLite | PublisherLite
  poetry?: unknown
}

/** User info embedded in a comment or a comment reply. */
export interface CommentAuthor {
  id: number
  username: string
  avatar: string
}

/**
 * Reply shape returned by `appendCommentsInfo`.
 *
 * NOTE: exactly like the original, when the replied user exists the numeric
 * `reply` field is overwritten with that user's lite object. The declared type
 * keeps the original numeric type and the object is cast in place.
 */
export interface CommentReplyOutput extends CommentReply {
  author?: CommentAuthor
}

export interface CommentOutput extends Comment {
  author?: CommentAuthor
  reply: CommentReplyOutput[]
}

/** Filter accepted by `find` (the legacy option object of the controller). */
export interface PostFindParams {
  local?: boolean
  status?: number
  uid?: number
  reason?: string
  beforeDate?: number
  afterDate?: number
}

export interface PostCreateParams {
  uid?: number
  date?: number
  content?: string
  thumbnails?: string[]
  images?: string[]
  imageSizes?: ImageSize[]
  pid?: string
  from?: string
  fromId?: string
  link?: string
}

export interface PostRemoveParams {
  uid: number
  id: number
}

export interface PostLikeParams {
  uid: number
  id: number
  time: number
}

export interface PostCommentParams {
  uid: number
  rid: string | number
  content: string
  time: number
  /** Present for a reply to an existing comment, absent for a root comment. */
  cid?: number
  reply?: number
}

/** Remove the zero-size images (thumbnails are filtered by the same indexes). */
function removeZeroSizeImages(post: PostOutput): void {
  post.images = post.images.filter(
    (_, i) => post.imageSizes[i] && post.imageSizes[i].w > 0
  )
  post.thumbnails = post.thumbnails.filter(
    (_, i) => post.imageSizes[i] && post.imageSizes[i].w > 0
  )
}

async function appendLikeInfo(posts: PostOutput[]): Promise<PostOutput[]> {
  const uids: number[] = []

  for (const post of posts) {
    if (!uids.includes(post.uid)) {
      uids.push(post.uid)
    }
    for (const item of post.likes) {
      if (!uids.includes(item.uid)) {
        uids.push(item.uid)
      }
    }
  }

  const userDocs = await User.find({ id: uids }).exec()
  const publisherDocs = await Publisher.find({ id: uids }).exec()
  type UserOrPublisherDoc = (typeof userDocs)[number] | (typeof publisherDocs)[number]
  const users: UserOrPublisherDoc[] = [...userDocs, ...publisherDocs]

  const userById: Record<number, UserOrPublisherDoc> = {}
  for (const item of users) {
    userById[item.id] = item
  }

  for (const post of posts) {
    const author = userById[post.uid]
    if (author) {
      const poetry = post.pid ? await PoetryService.findById(post.pid) : {}
      post.author = author.toLite()
      post.poetry = poetry
    }

    for (const item of post.likes) {
      const likedUser = userById[item.uid]
      if (likedUser) {
        item.id = item.uid
        item.username = likedUser.username
        item.avatar = likedUser.avatar
      }
    }
  }

  return posts
}

export async function find(params: PostFindParams = {}): Promise<PostOutput[]> {
  const { reason, beforeDate, afterDate } = params
  const filter: Record<string, unknown> = { ...params }
  delete filter.beforeDate
  delete filter.afterDate
  delete filter.reason

  const limit = 20
  let list: PostDoc[]
  if (reason) {
    if (reason === 'load') {
      list = await Post.find(filter as QueryFilter<Post>)
        .sort({ date: -1 })
        .limit(limit)
    } else if (reason === 'more' && afterDate) {
      list = await Post.find({ ...filter, date: { $lt: afterDate } } as QueryFilter<Post>)
        .sort({ date: -1 })
        .limit(limit)
    } else if (reason === 'refresh' && beforeDate) {
      list = await Post.find({ ...filter, date: { $gt: beforeDate } } as QueryFilter<Post>).sort({
        date: -1,
      })
    } else {
      list = []
    }
  } else {
    if (afterDate) {
      list = await Post.find({ ...filter, date: { $lt: afterDate } } as QueryFilter<Post>)
        .sort({ date: -1 })
        .limit(limit)
    } else if (beforeDate) {
      list = await Post.find({ ...filter, date: { $gt: beforeDate } } as QueryFilter<Post>).sort({
        date: -1,
      })
    } else {
      list = await Post.find(filter as QueryFilter<Post>)
        .sort({ date: -1 })
        .limit(limit)
    }
  }

  const result = await appendLikeInfo(
    list.map((item) => item.toObject() as unknown as PostOutput)
  )

  // Remove zero size image
  for (const item of result) {
    removeZeroSizeImages(item)
  }

  return result
}

export async function create(params: PostCreateParams, local = true): Promise<PostDoc> {
  const item = new Post()
  Utils.pushData(
    params as Record<string, unknown>,
    item as unknown as Record<string, unknown>,
    'uid date content thumbnails images imageSizes pid from fromId link'
  )
  item.local = local
  item.createAt = new Date()
  item.updateAt = item.createAt
  return item.save()
}

export async function remove(params: PostRemoveParams): Promise<boolean> {
  const { uid, id } = params
  const post = await Post.findOne({ uid, id }).exec()
  if (post) {
    post.status = 0
    await post.save()
  }
  return true
}

export async function appendCommentsInfo(
  ids: number | number[]
): Promise<CommentOutput[]> {
  const uids: number[] = []
  const idFilter = Array.isArray(ids) ? { $in: ids } : ids
  const comments = await Comment.find({ id: idFilter, status: 1 })
    .sort({ time: -1 })
    .exec()

  for (const item of comments) {
    if (!uids.includes(item.uid)) {
      uids.push(item.uid)
    }
    for (const r of item.reply) {
      if (!uids.includes(r.uid)) {
        uids.push(r.uid)
      }
      if (!uids.includes(r.reply)) {
        uids.push(r.reply)
      }
    }
  }

  const users = await User.find({ id: uids }).exec()
  const userById: Record<number, UserDoc> = {}
  for (const item of users) {
    userById[item.id] = item
  }

  const list: CommentOutput[] = []
  for (const item of comments) {
    const c = item.toObject() as unknown as CommentOutput
    const author = userById[item.uid]
    if (author) {
      c.author = {
        id: item.uid,
        username: author.username,
        avatar: author.avatar,
      }
    }

    c.reply = c.reply.filter((i) => i.status === 1)
    for (const r of c.reply) {
      const replyUser = userById[r.uid]
      if (replyUser) {
        r.author = {
          id: r.uid,
          username: replyUser.username,
          avatar: replyUser.avatar,
        }
      }
      const repliedUser = userById[r.reply]
      if (repliedUser) {
        // Original behaviour: the numeric `reply` id is replaced by the lite user.
        r.reply = {
          id: r.reply,
          username: repliedUser.username,
          avatar: repliedUser.avatar,
        } as unknown as number
      }
    }

    list.push(c)
  }

  return list
}

export async function findOne(id: number): Promise<PostDoc | null>
export async function findOne(id: number, detail: false): Promise<PostDoc | null>
export async function findOne(id: number, detail: true): Promise<PostOutput | null>
export async function findOne(
  id: number,
  detail = false
): Promise<PostDoc | PostOutput | null> {
  const post = await Post.findOne({ id }).exec()
  if (!post) return null

  let result: PostDoc | PostOutput = post
  if (detail) {
    result = (await appendLikeInfo([post.toObject() as unknown as PostOutput]))[0]
  }

  // Remove zero size image
  removeZeroSizeImages(result)

  return result
}

export async function count(uid: number): Promise<number> {
  return Post.countDocuments({ uid })
}

export async function addLike(params: PostLikeParams): Promise<PostDoc | null> {
  const { uid, id, time } = params
  const post = await findOne(id)
  if (!post) return null

  post.likes.push({
    uid,
    time,
  })

  return post.save()
}

export async function countLike(params: Record<string, unknown> = {}): Promise<number> {
  const posts = await Post.find(params as QueryFilter<Post>)
  let count = 0
  for (const item of posts) {
    if (Array.isArray(item.likes)) {
      count += 1
    }
  }

  return count
}

export async function removeLike(params: PostLikeParams): Promise<PostDoc | null> {
  const { uid, id } = params
  const post = await findOne(id)
  if (post) {
    post.likes = post.likes.filter((item) => {
      return item.uid !== uid
    })
    return post.save()
  }
  return null
}

export async function addComment(
  params: PostCommentParams
): Promise<CommentOutput[] | undefined> {
  const { uid, rid, content, time, cid, reply } = params
  const id = parseInt(String(rid))
  let comment: CommentDoc | null
  if (!cid) {
    comment = new Comment()
    comment.uid = uid
    comment.rid = String(rid)
    comment.content = content
    comment.time = time
    comment.type = 'post'
    comment.createAt = new Date()
    comment.updateAt = new Date()
  } else {
    comment = await Comment.findOne({ id: cid }).exec()
    if (!comment) return undefined
    const replyItem: CommentReply = {
      uid,
      content,
      time,
      reply: reply as number,
      status: 1,
    }
    comment.reply.push(replyItem as unknown as CommentReply)
    comment.updateAt = new Date()
  }

  const saved = await comment.save()
  if (saved) {
    const post = await findOne(id)
    if (!post) return undefined
    post.comments.push(saved.id)
    const s = await post.save()
    if (s) {
      return await appendCommentsInfo(saved.id)
    }
  }
  return undefined
}

export async function addViewCount(params: {
  id: number
}): Promise<PostDoc | null> {
  const { id } = params
  const post = await findOne(id)
  if (post) {
    post.viewCount += 1
    return post.save()
  }
  return null
}
