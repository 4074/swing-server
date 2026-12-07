import type { HydratedDocument, Types } from 'mongoose'
import { PoetryInfo, User } from '@/server/models'

export type PoetryInfoDoc = HydratedDocument<PoetryInfo>
export type PoetryInfoPlain = PoetryInfo & { _id: Types.ObjectId }

export interface PoetryInfoLikeParams {
  uid: number
  pid: string
  time: number
}

export interface PoetryInfoCommentParams {
  uid: number
  pid: string
  content: string
  time: number
}

/**
 * Port of the original `src/services/PoetryInfoService.js`.
 *
 * `detail = true` resolves the like/comment user info (username/avatar) the
 * same way the original did.
 */
export async function findOne(pid: string): Promise<PoetryInfoDoc | null>
export async function findOne(pid: string, detail: true): Promise<PoetryInfoPlain | null>
export async function findOne(
  pid: string,
  detail?: boolean
): Promise<PoetryInfoDoc | PoetryInfoPlain | null>
export async function findOne(
  pid: string,
  detail = false
): Promise<PoetryInfoDoc | PoetryInfoPlain | null> {
  const doc = await PoetryInfo.findOne({ pid }).exec()
  if (!doc) return null
  if (!detail) return doc

  const info = doc.toObject() as unknown as PoetryInfoPlain
  const uids: number[] = []
  for (const item of info.likes) {
    if (!uids.includes(item.uid)) {
      uids.push(item.uid)
    }
  }
  for (const item of info.comments) {
    if (!uids.includes(item.uid)) {
      uids.push(item.uid)
    }
  }

  const users = await User.find({ id: { $in: uids } }).exec()
  const userById: Record<number, HydratedDocument<User>> = {}
  for (const item of users) {
    userById[item.id] = item
  }

  for (const item of info.likes) {
    if (userById[item.uid]) {
      item.username = userById[item.uid].username
      item.avatar = userById[item.uid].avatar
    }
  }
  for (const item of info.comments) {
    if (userById[item.uid]) {
      item.author = {
        id: item.uid,
        username: userById[item.uid].username,
        avatar: userById[item.uid].avatar,
      }
    }
  }

  return info
}

export async function addLike(params: PoetryInfoLikeParams) {
  const { uid, pid, time } = params

  let info = await findOne(pid)
  if (!info) {
    info = new PoetryInfo()
    info.pid = pid
  }

  info.likes.push({
    uid,
    time,
  })

  return info.save()
}

export async function removeLike(params: PoetryInfoLikeParams) {
  const { uid, pid } = params

  const info = await findOne(pid)
  if (info) {
    info.likes = info.likes.filter((item) => {
      return item.uid !== uid
    })
    return info.save()
  }
  return undefined
}

export async function addComment(params: PoetryInfoCommentParams) {
  const { uid, pid, content, time } = params

  let info = await findOne(pid)
  if (!info) {
    info = new PoetryInfo()
    info.pid = pid
  }
  info.comments.push({
    uid,
    content,
    time,
  })
  return info.save()
}
