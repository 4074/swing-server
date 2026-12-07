import { PickupService } from '@/server/services'
import Utils from '@/server/utils/utils'
import { badRequest } from '@/server/api/response'
import { makeProp, types } from '@/server/api/validation'
import type { ApiContext } from '@/server/api/types'

/** Ported from `controllers/discover/PickupController.list`. */
export async function list(ctx: ApiContext) {
  const params = makeProp(ctx.data, {
    uid: types.number(),
  })
  if (!params) throw badRequest()

  const data = await PickupService.list(params.uid)
  return Utils.jsonit(data)
}

/** Ported from `controllers/discover/PickupController.match`. */
export async function match(ctx: ApiContext) {
  const params = makeProp(ctx.data, {
    uid: types.number().isRequired(),
    index: types.number().isRequired(),
  })
  if (!params) throw badRequest()

  const data = await PickupService.findOneByIndex(params.uid, params.index)
  return Utils.jsonit(data)
}

/** Ported from `controllers/discover/PickupController.pass`. */
export async function pass(ctx: ApiContext) {
  const params = makeProp(ctx.data, {
    uid: types.number().isRequired(),
    index: types.number().isRequired(),
  })
  if (!params) throw badRequest()

  const data = await PickupService.passMatch(params.uid, params.index)
  return Utils.jsonit(data)
}
