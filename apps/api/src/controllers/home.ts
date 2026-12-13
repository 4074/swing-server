import { normalizeHexColor, type KrSide } from '@swing/shared'
import { HomeService } from '@swing/core/services'
import Utils from '@swing/core/utils/utils'
import { badRequest } from '@/api/response'
import { makeProp, types } from '@/api/validation'
import type { ApiContext } from '@/api/types'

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

function parseSide(value?: string): KrSide | undefined {
  return value === 'left' || value === 'right' ? value : undefined
}

function parseColor(value?: string): string | undefined {
  const normalized = normalizeHexColor(value)
  return normalized ?? undefined
}

/** Ported from `HomeController.createKr`. */
export async function createKr(ctx: ApiContext) {
  console.log(ctx.params)
  const params = makeProp(ctx.data, {
    mode: types.string().isRequired(),
    author: types.string().isRequired(),
    title: types.string().isRequired(),
    content: types.array().isRequired(),
    image: types.string(),
    side: types.string(),
    color: types.string(),
  })
  if (!params) throw badRequest()

  const result = await HomeService.createKr({
    mode: params.mode,
    author: params.author,
    title: params.title,
    content: params.content as string[],
    image: params.image,
    side: parseSide(params.side),
    color: parseColor(params.color),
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
    image: types.string(),
    side: types.string(),
    color: types.string(),
  })
  if (!params) throw badRequest()

  const result = await HomeService.createKrPre({
    mode: params.mode,
    author: params.author,
    title: params.title,
    content: params.content as string[],
    dateid: params.dateid,
    image: params.image,
    side: parseSide(params.side),
    color: parseColor(params.color),
  })
  return Utils.jsonit(result)
}
