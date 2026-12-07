import type { HydratedDocument, QueryFilter, Types } from 'mongoose'
import { PoetryFavorite, User, type UserDefaultInfo } from '@/server/models'

export type PoetryFavoriteDoc = HydratedDocument<PoetryFavorite>
export type PoetryFavoritePlain = PoetryFavorite & { _id: Types.ObjectId }

/** Favorite document enriched with its owner (`d.author = ...` in original). */
export type PoetryFavoriteOutput = PoetryFavoritePlain & {
  author: UserDefaultInfo
}

export interface PoetryFavoriteSaveParams {
  id?: number
  uid: number
  name: string
  description: string
  privacy: boolean
  [key: string]: unknown
}

export interface SetPoetryFavoriteParams {
  pid: string
  addIds: number[]
  removeIds: number[]
}

/** Port of the original `src/services/PoetryFavoriteService.js`. */
export async function list(
  params: QueryFilter<PoetryFavorite> = {}
): Promise<PoetryFavoriteOutput[]> {
  const list: PoetryFavoriteOutput[] = []
  const source = await PoetryFavorite.find(params).sort({ id: -1 }).exec()

  for (const item of source) {
    const d = item.toObject() as unknown as PoetryFavoriteOutput
    d.author = (await User.findOne({ id: d.uid }).exec())!.getDefaultInfo()
    list.push(d)
  }

  return list
}

export async function listForFollow(
  params: QueryFilter<PoetryFavorite>,
  offset: number,
  count: number
): Promise<PoetryFavoriteOutput[]> {
  const list: PoetryFavoriteOutput[] = []
  const source = await PoetryFavorite.find(params)
    .sort({ id: -1 })
    .skip(offset)
    .limit(count)
    .exec()

  for (const item of source) {
    const d = item.toObject() as unknown as PoetryFavoriteOutput
    d.author = (await User.findOne({ id: d.uid }).exec())!.getDefaultInfo()
    list.push(d)
  }

  return list
}

export async function findOne(id: number) {
  return PoetryFavorite.findOne({ id }).exec()
}

export async function save(params: PoetryFavoriteSaveParams) {
  let favorite!: PoetryFavoriteDoc
  if (params.id && params.id > 0) {
    favorite = (await findOne(params.id))!
  } else {
    favorite = new PoetryFavorite()
    favorite.createAt = new Date()
  }

  for (const key of Object.keys(params)) {
    if (key !== 'id') {
      ;(favorite as unknown as Record<string, unknown>)[key] = params[key]
    }
  }

  favorite.updateAt = new Date()
  const result = await favorite.save()
  const d = result.toObject() as unknown as PoetryFavoriteOutput
  d.author = (await User.findOne({ id: d.uid }).exec())!.getDefaultInfo()

  return d
}

export async function remove(id: number) {
  const favorite = (await findOne(id))!
  favorite.status = 0
  favorite.updateAt = new Date()
  return favorite.save()
}

export async function setPoetryFavorite(params: SetPoetryFavoriteParams) {
  const { pid, addIds, removeIds } = params

  if (pid && addIds.length) {
    const adds = await PoetryFavorite.find({
      id: { $in: addIds },
      status: 1,
    }).exec()
    for (const item of adds) {
      item.pids.push(pid)
      item.updateAt = new Date()
      await item.save()
    }
  }

  if (pid && removeIds.length) {
    const removes = await PoetryFavorite.find({
      id: { $in: removeIds },
      status: 1,
    }).exec()
    for (const item of removes) {
      item.pids = item.pids.filter((i) => i !== pid)
      item.updateAt = new Date()
      await item.save()
    }
  }

  return true
}
