import { FakeService } from '@swing/core/services'
import Utils from '@swing/core/utils/utils'
import type { ApiContext } from '@/api/types'

/** Ported from `FakeController.insertUser`. */
export async function insertUser(_ctx: ApiContext) {
  const result = await FakeService.insertUser()
  return Utils.jsonit(result)
}
