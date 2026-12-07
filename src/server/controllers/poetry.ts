import type { QueryFilter } from 'mongoose'
import {
  PoetryActionService,
  PoetryFavoriteService,
  PoetryInfoService,
  PoetryModifyService,
  PoetryService,
} from '@/server/services'
import type { PoetryFavorite } from '@/server/models'
import Utils, { type ApiEnvelope } from '@/server/utils/utils'
import { badRequest } from '@/server/api/response'
import { makeProp, types } from '@/server/api/validation'
import type { ApiContext } from '@/server/api/types'

/** Port of the original `src/controllers/PoetryController.js`. */
export async function list(ctx: ApiContext) {
  // Same validation as the original, but this is the only GET endpoint: the
  // legacy `data` object may be absent because GET requests carry their
  // payload as query params (`/api/poetry?author=李白`).
  const source = ctx.data && typeof ctx.data === 'object' ? ctx.data : ctx.params
  const params = makeProp(source, {
    author: types.string().isRequired(),
  })
  if (!params) throw badRequest()

  return PoetryService.list(params)
}

export async function favoritePoetryList(ctx: ApiContext) {
  const params = makeProp(ctx.data, {
    id: types.number().isRequired(),
  })
  if (!params) throw badRequest()

  const favorite = await PoetryFavoriteService.findOne(params.id)
  let result: unknown[] = []

  if (favorite && favorite.pids.length) {
    result = await PoetryService.list({ _id: favorite.pids })
  }

  return Utils.jsonit(result)
}

export async function like(ctx: ApiContext) {
  const params = makeProp(ctx.data, {
    uid: types.number().isRequired(),
    pid: types.string().isRequired(),
    like: types.bool().isRequired(),
    time: types.number().isRequired(),
  })
  if (!params) throw badRequest()

  const result = await PoetryActionService.like(params.uid, params.pid, params.like)
  const json = Utils.jsonit(result) as ApiEnvelope<unknown> & { evaluate?: boolean }

  if (params.like) {
    // The original controller did not await these two writes.
    void PoetryInfoService.addLike(params).catch((error: unknown) => {
      console.error('[poetry] addLike failed:', error)
    })
    const count = await PoetryActionService.countLike(params.uid)
    console.log(count)
    if (count === 1) {
      json.evaluate = true
    }
  } else {
    void PoetryInfoService.removeLike(params).catch((error: unknown) => {
      console.error('[poetry] removeLike failed:', error)
    })
  }

  return json
}

export async function comment(ctx: ApiContext) {
  const params = makeProp(ctx.data, {
    uid: types.number().isRequired(),
    pid: types.string().isRequired(),
    content: types.string().isRequired(),
    time: types.number().isRequired(),
  })
  if (!params) throw badRequest()

  const result = await PoetryInfoService.addComment(params)
  const comment = result.comments[result.comments.length - 1]
  comment.author = {
    id: comment.uid,
    username: ctx.user!.username,
    avatar: ctx.user!.avatar,
  }

  return Utils.jsonit({ comment })
}

export async function saveFavorite(ctx: ApiContext) {
  const params = makeProp(ctx.data, {
    id: types.number().isRequired(),
    uid: types.number().isRequired(),
    name: types.string().isRequired(),
    description: types.string().isRequired(),
    privacy: types.bool().isRequired(),
  })
  if (!params) throw badRequest()

  const result = await PoetryFavoriteService.save(params)

  return Utils.jsonit(result)
}

export async function removeFavorite(ctx: ApiContext) {
  const params = makeProp(ctx.data, {
    id: types.number().isRequired(),
  })
  if (!params) throw badRequest()

  const result = await PoetryFavoriteService.remove(params.id)
  return Utils.jsonit(result)
}

export async function favoriteList(ctx: ApiContext) {
  const params = makeProp(ctx.data, {
    uid: types.number().isRequired(),
  })
  if (!params) throw badRequest()

  const result = await PoetryFavoriteService.list({ uid: params.uid, status: 1 })
  return Utils.jsonit(result)
}

export async function favoriteFollowList(ctx: ApiContext) {
  const params = makeProp(ctx.data, {
    uid: types.number().isRequired(),
    offset: types.number(),
    keyword: types.string(),
  })
  if (!params) throw badRequest()

  params.offset = params.offset || 0
  params.keyword = params.keyword || ''
  const query: QueryFilter<PoetryFavorite> = {
    uid: { $ne: params.uid },
    status: 1,
  }
  if (params.keyword) {
    query.$or = [
      { name: new RegExp('.*' + params.keyword + '.*') },
      { description: new RegExp('.*' + params.keyword + '.*') },
    ]
  }

  const result = await PoetryFavoriteService.listForFollow(query, params.offset, 10)
  return Utils.jsonit(result)
}

export async function favoritePoetry(ctx: ApiContext) {
  const params = makeProp(ctx.data, {
    pid: types.string().isRequired(),
    addIds: types.array().isRequired(),
    removeIds: types.array().isRequired(),
  })
  if (!params) throw badRequest()

  const result = await PoetryFavoriteService.setPoetryFavorite({
    pid: params.pid,
    addIds: params.addIds as number[],
    removeIds: params.removeIds as number[],
  })
  return Utils.jsonit(result)
}

export async function createPoetryModify(ctx: ApiContext) {
  const params = makeProp(ctx.data, {
    uid: types.number().isRequired(),
    pid: types.string().isRequired(),
    content: types.string().isRequired(),
    date: types.number().isRequired(),
  })
  if (!params) throw badRequest()

  const result = await PoetryModifyService.create(params)
  return Utils.jsonit(result)
}

export async function modifyList(ctx: ApiContext) {
  const params = makeProp(ctx.data, {
    pid: types.string(),
    uid: types.number(),
  })
  if (!params || (!params.pid && !params.uid)) throw badRequest()

  const list = await PoetryModifyService.list(params)
  return Utils.jsonit({ list })
}
