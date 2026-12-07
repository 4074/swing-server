import { HomeService } from '@/server/services'
import Utils from '@/server/utils/utils'
import { badRequest } from '@/server/api/response'
import { makeProp, types } from '@/server/api/validation'
import type { ApiContext } from '@/server/api/types'

/** Ported from `HomeController.list`. */
export async function list(ctx: ApiContext) {
  const params = makeProp(ctx.data, {
    uid: types.number(),
    afterId: types.number(),
    beforeId: types.number(),
  })
  if (!params) throw badRequest()

  const list = await HomeService.list(params)
  return Utils.jsonit({ list })
}

/** Ported from `HomeController.createKr`. */
export async function createKr(ctx: ApiContext) {
  console.log(ctx.params)
  const params = makeProp(ctx.data, {
    mode: types.string().isRequired(),
    author: types.string().isRequired(),
    title: types.string().isRequired(),
    content: types.array().isRequired(),
  })
  if (!params) throw badRequest()

  const result = await HomeService.createKr({
    mode: params.mode,
    author: params.author,
    title: params.title,
    content: params.content as string[],
  })
  return Utils.jsonit(result)
}

/** Ported from `HomeController.createKrPre`. */
export async function createKrPre(ctx: ApiContext) {
  console.log(ctx.params)
  const params = makeProp(ctx.data, {
    mode: types.string().isRequired(),
    author: types.string().isRequired(),
    title: types.string().isRequired(),
    content: types.array().isRequired(),
    dateid: types.number().isRequired(),
  })
  if (!params) throw badRequest()

  const result = await HomeService.createKrPre({
    mode: params.mode,
    author: params.author,
    title: params.title,
    content: params.content as string[],
    dateid: params.dateid,
  })
  return Utils.jsonit(result)
}
