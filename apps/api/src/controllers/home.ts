import { normalizeHexColor, type KrColor, type KrSide } from '@swing/shared'
import { HomeService } from '@swing/core/services'
import Utils from '@swing/core/utils/utils'
import { badRequest } from '@/api/response'
import { makeProp, types } from '@/api/validation'
import type { ApiContext } from '@/api/types'

/** List HomeCards published up to now, paginated by `publishAt` (Unix ms). */
export async function list(ctx: ApiContext) {
  const params = makeProp(ctx.data, {
    uid: types.number(),
    after: types.number(),
    before: types.number(),
  })
  if (!params) throw badRequest()

  const list = await HomeService.list(params)
  return Utils.jsonit({ list })
}

function parseSide(value?: string): KrSide | undefined {
  return value === 'left' || value === 'right' ? value : undefined
}

function parseColor(value?: Record<string, unknown>): KrColor | undefined {
  if (!value) return undefined
  const background =
    typeof value.background === 'string'
      ? (normalizeHexColor(value.background) ?? undefined)
      : undefined
  const text =
    typeof value.text === 'string' ? (normalizeHexColor(value.text) ?? undefined) : undefined
  if (!background && !text) return undefined
  return {
    ...(background ? { background } : {}),
    ...(text ? { text } : {}),
  }
}

/** Create a "五时一刻" (`kr`) HomeCard (immediate or scheduled by `dateid` + `mode`). */
export async function createKr(ctx: ApiContext) {
  console.log(ctx.params)
  const params = makeProp(ctx.data, {
    mode: types.string().isRequired(),
    author: types.string().isRequired(),
    title: types.string().isRequired(),
    content: types.array().isRequired(),
    dateid: types.number(),
    description: types.string(),
    image: types.string(),
    side: types.string(),
    color: types.object(),
  })
  if (!params) throw badRequest()

  const result = await HomeService.createKr({
    mode: params.mode,
    author: params.author,
    title: params.title,
    content: params.content as string[],
    dateid: params.dateid,
    description: params.description,
    image: params.image,
    side: parseSide(params.side),
    color: parseColor(params.color),
  })
  return Utils.jsonit(result)
}
