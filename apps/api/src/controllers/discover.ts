import { PoetryService } from '@swing/core/services'
import Utils from '@swing/core/utils/utils'
import { badRequest } from '@/api/response'
import { makeProp, types } from '@/api/validation'
import type { ApiContext } from '@/api/types'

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
