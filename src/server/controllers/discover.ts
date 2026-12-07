import { PoetryService } from '@/server/services'
import Utils from '@/server/utils/utils'
import { badRequest } from '@/server/api/response'
import { makeProp, types } from '@/server/api/validation'
import type { ApiContext } from '@/server/api/types'

/** Ported from `DiscoverController.createPoetry`. */
export async function createPoetry(ctx: ApiContext) {
  const params = makeProp(ctx.data, {
    start: types.string().isRequired(),
    format: types.string().isRequired(),
    style: types.string().isRequired(),
  })
  if (!params) throw badRequest()

  const poetry = await PoetryService.createHead({
    num: ['5', '7'][parseInt(params.format) - 1],
    type: params.style,
    key: params.start,
  })

  return Utils.jsonit({ poetry })
}
