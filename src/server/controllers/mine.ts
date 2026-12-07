import {
  ChatService,
  MineService,
  NotifyService,
  PoetryFavoriteService,
  PoetryModifyService,
  PostService,
  UserFollowService,
  UserService,
} from '@/server/services'
import { UserFollow, UserReadHistory } from '@/server/models'
import Utils from '@/server/utils/utils'
import { badRequest } from '@/server/api/response'
import { makeProp, types } from '@/server/api/validation'
import type { ApiContext } from '@/server/api/types'
import { upload as uploadToCos } from '@/server/utils/cos'
import fs from 'node:fs'
import { sendBadge } from '@/server/socket/emitter'
import cityData from '@/server/data/city.json'

/** Minimal shapes of the (possibly still placeholder) peer service results. */
interface FavoriteSummary {
  pids: string[]
}

interface ModifySummary {
  status: string
}

type FavoriteListFn = (params: Record<string, unknown>) => Promise<FavoriteSummary[]>
type ModifyListFn = (
  params: Record<string, unknown>,
  isPure?: boolean
) => Promise<ModifySummary[]>
type CountLikeFn = (params: Record<string, unknown>) => Promise<number>
type UnreadCountFn = (uid: number) => Promise<number>

/**
 * Port of the original `src/controllers/MineController.js`.
 *
 * Handlers return the payload that used to be assigned to `ctx.body`; the
 * dispatcher serialises it exactly like Koa did.
 */
export async function followFavoriteList(ctx: ApiContext) {
  const params = makeProp(ctx.data, {
    uid: types.number().isRequired(),
  })

  if (!params) throw badRequest()

  const result = await UserFollowService.getFavoriteList(params.uid)
  return Utils.jsonit(result)
}

export async function followFavorite(ctx: ApiContext) {
  const params = makeProp(ctx.data, {
    uid: types.number().isRequired(),
    id: types.number().isRequired(),
    follow: types.bool().isRequired(),
  })

  if (!params) throw badRequest()

  const result = await UserFollowService.followFavorite(params.uid, params.id, params.follow)
  return Utils.jsonit(result)
}

export async function readHistoryList(ctx: ApiContext) {
  const params = makeProp(ctx.data, {
    uid: types.number().isRequired(),
  })

  if (!params) throw badRequest()

  const result = await MineService.findReadHistory(params.uid)
  return Utils.jsonit(result)
}

export async function user(ctx: ApiContext) {
  const params = makeProp(ctx.data, {
    id: types.number().isRequired(),
  })

  if (!params) throw badRequest()

  const userDoc = await UserService.findById(params.id)
  if (!userDoc) {
    throw new Error('user not found')
  }

  return Utils.jsonit({ user: userDoc.getDefaultInfo() })
}

export async function userIndicator(ctx: ApiContext) {
  const params = makeProp(ctx.data, {
    id: types.number().isRequired(),
  })

  if (!params) throw badRequest()

  const userDoc = await UserService.findById(params.id)
  if (!userDoc) {
    throw new Error('user not found')
  }

  const level = 38
  const like = await (PostService.countLike as unknown as CountLikeFn)({ uid: params.id })

  const followDoc = await UserFollow.findOne({ uid: params.id }).exec()
  const follow = followDoc
    ? { from: followDoc.uids.length, to: followDoc.followers.length }
    : { from: 0, to: 0 }

  let followed = false
  if (ctx.user) {
    followed = await UserFollowService.isFollowUser(ctx.user.id, params.id)
  }

  const history = await MineService.findReadHistory(params.id, 'poetry')
  const favorite = await (PoetryFavoriteService.list as unknown as FavoriteListFn)({
    uid: params.id,
    status: 1,
  })

  const modifyList = await (PoetryModifyService.list as unknown as ModifyListFn)(
    { uid: params.id },
    true
  )
  const modify = {
    total: modifyList.length,
    success: modifyList.filter((m) => m.status === '已采纳').length,
  }

  return Utils.jsonit({
    user: userDoc.getDefaultInfo(),
    level,
    like,
    follow,
    followed,
    history,
    favorite,
    modify,
  })
}

export async function userSummary(ctx: ApiContext) {
  const params = makeProp(ctx.data, {
    id: types.number().isRequired(),
  })

  if (!params) throw badRequest()

  void sendBadge(params.id)

  const userDoc = await UserService.findById(params.id)
  const result = (userDoc ? userDoc.toObject() : {}) as unknown as Record<string, unknown>

  const history = await UserReadHistory.countDocuments({
    uid: params.id,
    type: 'poetry',
    date: { $gt: Utils.getWeekStartTime() },
  })

  const favorite = await (PoetryFavoriteService.list as unknown as FavoriteListFn)({
    uid: params.id,
    status: 1,
  })
  const modifyList = await (PoetryModifyService.list as unknown as ModifyListFn)(
    { uid: params.id },
    true
  )

  const followDoc = await UserFollow.findOne({ uid: params.id }).exec()
  const follow = followDoc
    ? { from: followDoc.uids.length, to: followDoc.followers.length }
    : { from: 0, to: 0 }

  let favoritePoetryCount = 0
  for (const item of favorite) {
    favoritePoetryCount += item.pids.length
  }

  const unreadNotify = await NotifyService.findUserNotify(params.id, true)
  const unreadChat = await (ChatService.getUnreadMessageCount as unknown as UnreadCountFn)(
    params.id
  )

  result.notify = unreadNotify + unreadChat
  result.follow = follow
  result.history = history
  result.favorite = { list: favorite.length, poetry: favoritePoetryCount }
  result.modify = {
    total: modifyList.length,
    success: modifyList.filter((m) => m.status === '已采纳').length,
  }

  return Utils.jsonit(result)
}

export async function province() {
  return Utils.jsonit({ province: cityData as unknown as unknown[] })
}

export async function upload(ctx: ApiContext) {
  const params = makeProp(JSON.parse(ctx.data as string), {
    id: types.number().isRequired(),
    type: types.string().isRequired(),
  })

  if (!params || !ctx.user) throw badRequest()

  const item = ctx.files[0]
  if (!item) throw badRequest()

  // Temp files are named `upload_<random>` by the request parser; strip the
  // prefix and keep the original `<type>/<name>.jpeg` COS object key.
  const nameParts = item.path.split('/')
  const basename = nameParts[nameParts.length - 1].replace('upload_', '')
  const filetype = 'jpeg'
  let filename = params.type + '/' + basename + '.' + filetype

  const uploadResult = await uploadToCos(filename, item.path)
  if (uploadResult.statusCode === 200) {
    fs.unlink(item.path, () => {})
    filename = 'https://' + uploadResult.Location
    const userDoc = await UserService.findById(params.id)
    if (userDoc) {
      if (params.type === 'avatar') {
        userDoc.avatar = filename
      } else {
        userDoc.cover = filename
      }
      await userDoc.save()
    }
    return Utils.jsonit({ url: filename })
  }

  return Utils.jsonit(false)
}

export async function followUser(ctx: ApiContext) {
  const params = makeProp(ctx.data, {
    uid: types.number().isRequired(),
    id: types.number().isRequired(),
    follow: types.bool().isRequired(),
  })

  if (!params) throw badRequest()

  if (params.uid === params.id) {
    return Utils.jsonit(false, '无法关注自己')
  }

  const result = await UserFollowService.followUser(params.uid, params.id, params.follow)
  if (params.follow) {
    void NotifyService.createNotify(params.uid, 2, params.id, 'user', 'follow').catch(
      (error: unknown) => {
        console.error('[mine] createNotify failed:', error)
      }
    )
  }
  return Utils.jsonit(!!result)
}

export async function followList(ctx: ApiContext) {
  const params = makeProp(ctx.data, {
    uid: types.number().isRequired(),
    users: types.array(),
  })

  if (!params) throw badRequest()

  const result = await UserFollowService.getUserList(
    params.uid,
    params.users as number[] | undefined
  )
  return Utils.jsonit(result)
}

export async function notify(ctx: ApiContext) {
  const params = makeProp(ctx.data, {
    uid: types.number().isRequired(),
  })

  if (!params || !ctx.user) throw badRequest()

  const notifyList = await NotifyService.findUserNotify(params.uid)
  const chat = await (ChatService.getUnreadMessageCount as unknown as UnreadCountFn)(
    params.uid
  )
  return Utils.jsonit({ notify: notifyList, chat })
}

export async function readNotify(ctx: ApiContext) {
  const params = makeProp(ctx.data, {
    uid: types.number().isRequired(),
    ids: types.array().isRequired(),
  })

  if (!params) throw badRequest()

  const result = await NotifyService.readUserNotify(params.uid, params.ids as number[])
  return Utils.jsonit(result)
}

export async function hasBadge(ctx: ApiContext) {
  const params = makeProp(ctx.data, {
    uid: types.number().isRequired(),
  })

  if (!params || !ctx.user) throw badRequest()

  let has = false
  const unreadNotify = await NotifyService.findUserNotify(params.uid, true)
  if (unreadNotify) {
    has = true
  }

  return Utils.jsonit({ has })
}
