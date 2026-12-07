import type { QueryFilter, Types } from 'mongoose'
import { Poetry } from '@/server/models'
import { getCache, setCache } from '@/server/utils/redis'
import Utils from '@/server/utils/utils'
import * as showapi from '@/server/utils/showapi'
import * as CollectionService from './collection'

const CACHE_KEY = {
  list: 'PoetryService/list/',
  famous: 'PoetryService/famous/',
}

/** Single-line poetry card returned by `list` (same subset as the original). */
export interface PoetryListItem {
  _id: string
  title: string
  description: string
  author: string
  dynasty: string
}

/** Subset returned by `famous` (the original kept the raw `_id` here). */
export interface FamousPoetryItem {
  _id: Types.ObjectId
  title: string
  description: string
  author: string
}

/** Port of the original `src/services/PoetryService.js`. */
export async function list(
  params: QueryFilter<Poetry> = {},
  refresh = false
): Promise<PoetryListItem[]> {
  const cache_key = CACHE_KEY.list + Utils.md5(params)

  if (!refresh) {
    const cache = await getCache<PoetryListItem[]>(cache_key)
    if (cache) {
      console.info('Read cache from', cache_key)
      return cache
    }
  }

  const data = await Poetry.find(params).exec()
  const result = data.map((item) => ({
    _id: item._id.toString(),
    title: item.title,
    description: item.paragraphs[0],
    author: item.author,
    dynasty: item.dynasty,
  }))

  await setCache(cache_key, result)
  return result
}

export async function famous(refresh = false): Promise<FamousPoetryItem[]> {
  const cache_key = CACHE_KEY.famous + Utils.md5(undefined)

  if (!refresh) {
    const cache = await getCache<FamousPoetryItem[]>(cache_key)
    if (cache) {
      console.info('Read cache from', cache_key)
      return cache
    }
  }

  const data = await Poetry.find({ author: ['李白', '杜甫'] })
    .limit(100)
    .exec()
  const result = data.map((item) => ({
    _id: item._id,
    title: item.title,
    description: item.paragraphs[0],
    author: item.author,
  }))

  await setCache(cache_key, result)
  return result
}

export async function findOneByParams(params: QueryFilter<Poetry>) {
  const data = await Poetry.find(params).exec()
  if (data && data.length > 0) {
    return data[0].toObject()
  }
  return undefined
}

export async function findById(id: string) {
  const data = await Poetry.findById(id).exec()
  // The original crashed (TypeError) on a missing document; `data!` keeps the
  // same runtime behaviour for unknown ids.
  return data!.toObject()
}

export async function findByCollection(id: string) {
  const collection = await CollectionService.findById(id)
  const result: Array<{ title: string; data: PoetryListItem[] }> = []

  for (const g of collection.poetrys) {
    const poetrys = await list({ id: g.data })

    if (collection.type !== '教材') {
      // sortByAuthorCount(poetrys)
    }

    result.push({
      title: g.title,
      data: poetrys,
    })
  }

  return result
}

export interface CreateHeadParams {
  num?: string
  type?: string
  yayuntype?: string
  key: string
}

/**
 * "藏头诗" generator used by `discover/create_poetry`.
 *
 * Kept the original signature/rejection behaviour: the returned promise is
 * rejected without a reason when ShowAPI answers with an error or no list.
 */
export async function createHead(params: CreateHeadParams): Promise<string[][]> {
  const data = await showapi.post({
    num: params.num || '5',
    type: params.type || '1',
    yayuntype: params.yayuntype || '2',
    key: params.key,
  })

  if (data.showapi_res_code !== 0 || !data.showapi_res_body?.list) {
    return Promise.reject()
  }

  const result: string[][] = []
  for (const item of data.showapi_res_body.list) {
    const s = item.replace(/[，,。]/g, '-split-')
    const p = s.split('-split-').filter((i) => !!i)
    const r: string[] = []

    let i = 0
    while (i < p.length) {
      r.push(p[i] + (i % 2 ? '。' : '，'))
      i++
    }

    result.push(r)
  }

  return result
}

export function sortByAuthorCount(poetrys: Array<{ author: string }>): void {
  const authors_count: Record<string, number> = {}

  for (const p of poetrys) {
    authors_count[p.author] = (authors_count[p.author] || 0) + 1
  }

  if (Object.values(authors_count).length > 1) {
    poetrys.sort((a, b) =>
      authors_count[a.author] >= authors_count[b.author] ? -1 : 1
    )
  }
}
