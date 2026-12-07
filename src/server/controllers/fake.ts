import { FakeService } from '@/server/services'
import Utils from '@/server/utils/utils'
import type { ApiContext } from '@/server/api/types'

/** Ported from `FakeController.insertUser`. */
export async function insertUser(_ctx: ApiContext) {
  const result = await FakeService.insertUser()
  return Utils.jsonit(result)
}
