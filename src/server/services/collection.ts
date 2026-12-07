import type { HydratedDocument, QueryFilter } from 'mongoose'
import { Collection } from '@/server/models'

/**
 * Port of the original `src/services/CollectionService.js`.
 *
 * NOTE: the original had the Redis cache disabled (commented out), so the
 * `refresh` argument is kept only for signature compatibility.
 */
export interface CollectionGroupOutput {
  type: string
  data: HydratedDocument<Collection>[]
}

export async function list(
  params: QueryFilter<Collection> = {},
  refresh = false
): Promise<CollectionGroupOutput[]> {
  void refresh

  const { type } = params
  const data = await Collection.find(params).exec()
  const data_by_type: Record<string, CollectionGroupOutput> = {}
  for (const item of data) {
    if (type && Array.isArray(type) && type.indexOf(item.type) < 0) continue

    if (!data_by_type[item.type]) {
      data_by_type[item.type] = {
        type: item.type,
        data: [],
      }
    }
    data_by_type[item.type].data.push(item)
  }

  const result = Object.values(data_by_type)
  if (type && Array.isArray(type)) {
    result.sort((a, b) => (type.indexOf(a.type) < type.indexOf(b.type) ? -1 : 1))
  }

  for (const g of result) {
    g.data.sort((a, b) => (a.index < b.index ? -1 : 1))
  }

  return result
}

export async function findById(id: string) {
  const data = await Collection.findById(id).exec()
  // The original crashed (TypeError) on a missing document; `data!` keeps the
  // same runtime behaviour for unknown ids.
  return data!.toObject()
}
