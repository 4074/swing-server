import { PoetryFavorite, User, UserFollow } from '@/server/models'
import type { UserDefaultInfo } from '@/server/models'
import * as UserService from './user'

/** A followed-user entry returned by `getUserList`. */
export interface FollowUserInfo {
  user: {
    id: number
    username: string
    avatar: string
  }
  signature: string
  followed?: boolean
}

export interface FollowListResult {
  from: FollowUserInfo[]
  to: FollowUserInfo[]
}

/** A `PoetryFavorite` with its resolved author (the original added it at runtime). */
type FavoriteWithAuthor = Record<string, unknown> & {
  uid: number
  author?: UserDefaultInfo
}

/**
 * Port of the original `src/services/UserFollowService.js`.
 *
 * `UserFollow` documents store three id lists:
 *  - `uids`: users this user follows;
 *  - `followers`: users following this user;
 *  - `fids`: favorite (collection) ids this user follows.
 */
export async function getFavoriteList(uid: number): Promise<FavoriteWithAuthor[]> {
  const follow = await UserFollow.findOne({ uid }).exec()

  if (follow && follow.fids.length > 0) {
    const list = await PoetryFavorite.find({ id: follow.fids, status: 1 }).exec()
    const result: FavoriteWithAuthor[] = []
    for (const item of list) {
      const d = item.toObject() as unknown as FavoriteWithAuthor
      const author = await UserService.findById(d.uid)
      if (author) {
        d.author = author.getDefaultInfo()
      }
      result.push(d)
    }
    return result
  }
  return []
}

export async function getUserList(
  uid: number,
  users?: number[]
): Promise<FollowListResult> {
  const follow = await UserFollow.findOne({ uid }).exec()
  let from: FollowUserInfo[] = []
  let to: FollowUserInfo[] = []

  if (users && users.length) {
    const followUids = follow ? follow.uids : []
    from = (await getUserInfo(users)).map((item) => ({
      ...item,
      followed: followUids.indexOf(item.user.id) >= 0,
    }))
  } else {
    if (follow) {
      from = (await getUserInfo(follow.uids)).map((item) => ({
        ...item,
        followed: true,
      }))

      to = (await getUserInfo(follow.followers)).map((item) => ({
        ...item,
        followed: follow.uids.indexOf(item.user.id) >= 0,
      }))
    }
  }

  return { from, to }
}

async function getUserInfo(
  uids: number[]
): Promise<Array<Omit<FollowUserInfo, 'followed'>>> {
  const users = await User.find({ id: uids }).exec()
  return users.map((item) => ({
    user: {
      id: item.id,
      username: item.username,
      avatar: item.avatar,
    },
    signature: item.signature,
  }))
}

export async function followFavorite(uid: number, id: number, isFollow: boolean) {
  const favorite = await PoetryFavorite.findOne({ id, status: 1 }).exec()
  if (!favorite) {
    throw new Error('favorite not found')
  }
  let follow = await UserFollow.findOne({ uid }).exec()

  if (!follow) {
    follow = new UserFollow()
    follow.uid = uid
    follow.uids = []
    follow.fids = []
  }

  if (isFollow) {
    if (follow.fids.indexOf(id) < 0) {
      follow.fids.push(id)
    }
    if (favorite.followers.indexOf(uid) < 0) {
      favorite.followers.push(uid)
    }
  } else {
    follow.fids = follow.fids.filter((item) => item !== id)
    favorite.followers = favorite.followers.filter((item) => item !== uid)
  }

  await follow.save()

  return favorite.save()
}

export async function followUser(uid: number, id: number, isFollow: boolean) {
  let follow = await UserFollow.findOne({ uid }).exec()
  let beFollow = await UserFollow.findOne({ uid: id }).exec()

  if (!follow) {
    follow = new UserFollow()
    follow.uid = uid
    follow.uids = []
    follow.fids = []
  }

  if (!beFollow) {
    beFollow = new UserFollow()
    beFollow.uid = id
    beFollow.followers = []
  }

  if (isFollow) {
    if (follow.uids.indexOf(id) < 0) {
      follow.uids.push(id)
    }
    if (beFollow.followers.indexOf(uid) < 0) {
      beFollow.followers.push(uid)
    }
  } else {
    follow.uids = follow.uids.filter((item) => item !== id)
    beFollow.followers = beFollow.followers.filter((item) => item !== uid)
  }

  await beFollow.save()

  return follow.save()
}

export async function isFollowUser(uid: number, id: number): Promise<boolean> {
  const follow = await UserFollow.findOne({ uid }).exec()
  if (follow) {
    return follow.uids.indexOf(id) >= 0
  }
  return false
}
