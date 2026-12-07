import type { HydratedDocument, QueryFilter } from 'mongoose'
import { Category } from '@/server/models'
import { getCache, setCache } from '@/server/utils/redis'
import Utils from '@/server/utils/utils'

const CACHE_KEY = {
  list: 'CategoryService/list/',
}

export interface CategoryGroupOutput {
  type: string
  data: HydratedDocument<Category>[]
}

/** Port of the original `src/services/CategoryService.js`. */
export async function list(
  params: QueryFilter<Category> = {},
  refresh = false
): Promise<CategoryGroupOutput[]> {
  const cache_key = CACHE_KEY.list + Utils.md5(params)

  if (!refresh) {
    const cache = await getCache<CategoryGroupOutput[]>(cache_key)
    if (cache) {
      console.info('Read cache from', cache_key)
      return cache
    }
  }

  const sort_rule = ['主题', '写景', '节日']
  const data = await Category.find(params).exec()
  const data_by_type: Record<string, CategoryGroupOutput> = {}
  for (const item of data) {
    if (!data_by_type[item.type]) {
      data_by_type[item.type] = {
        type: item.type,
        data: [],
      }
    }
    data_by_type[item.type].data.push(item)
  }

  const result = Object.values(data_by_type)
  result.sort((a, b) =>
    sort_rule.indexOf(a.type) < sort_rule.indexOf(b.type) ? -1 : 1
  )

  await setCache(cache_key, result)
  return result
}
