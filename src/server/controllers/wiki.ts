import {
  AuthorService,
  CollectionService,
  MineService,
  PoetryActionService,
  PoetryInfoService,
  PoetryService,
} from '@/server/services'
import Utils from '@/server/utils/utils'
import { badRequest } from '@/server/api/response'
import { makeProp, types } from '@/server/api/validation'
import type { ApiContext } from '@/server/api/types'

/** Port of the original `src/controllers/WikiController.js`. */
export async function meta() {
  const group = [
    { key: 'category', title: '分类' },
    { key: 'collection', title: '书籍' },
    { key: 'author', title: '作者' },
  ]

  return Utils.jsonit({ group })
}

export async function group(ctx: ApiContext) {
  const params = makeProp(ctx.data, {
    type: types.string().isRequired(),
  })
  if (!params) throw badRequest()

  let group: unknown[] = []
  switch (params.type) {
    case 'collection':
      group = await CollectionService.list({
        type: ['教材', '典籍'],
      })
      break
    case 'category':
      group = await CollectionService.list({
        type: ['流派', '情感', '季节', '节日', '物象'],
      })
      break
    case 'author':
      group = await AuthorService.listGrouped()
      break
    default:
      break
  }

  return Utils.jsonit({ group })
}

export async function poetry(ctx: ApiContext) {
  const params = makeProp(ctx.data, {
    author: types.string().isRequired(),
  })
  if (!params) throw badRequest()

  const list = await PoetryService.list(params)
  const author = await AuthorService.findByName(params.author)
  if (Utils.isVersionGreaterWithCtx(ctx, '1.0.2')) {
    if (author) {
      return Utils.jsonit({ list, author })
    }
    return Utils.jsonit(false)
  }

  return Utils.jsonit(list)
}

export async function poetryByCollection(ctx: ApiContext) {
  const params = makeProp(ctx.data, {
    id: types.string().isRequired(),
  })
  if (!params) throw badRequest()

  const result = await PoetryService.findByCollection(params.id)
  return Utils.jsonit(result)
}

export async function poetryDetail(ctx: ApiContext) {
  const params = makeProp(ctx.data, {
    id: types.string().isRequired(),
  })
  if (!params) throw badRequest()

  const content = await PoetryService.findById(params.id)

  let action: unknown = {}
  if (ctx.user) {
    const a = await PoetryActionService.findOne(ctx.user.id, String(content._id))
    if (a) {
      action = a
    }
  }
  const info = await PoetryInfoService.findOne(String(content._id), true)
  let readHistoryId: number | undefined
  if (ctx.user) {
    const history = await MineService.addReadHistory(ctx.user.id, params.id, ctx.date)
    if (history) {
      readHistoryId = history.id
    }
  }

  const author = await AuthorService.findByName(content.author)

  return Utils.jsonit({ author, content, action, info, readHistoryId })
}

export async function poetryContent(ctx: ApiContext) {
  const params = makeProp(ctx.data, {
    id: types.string().isRequired(),
  })
  if (!params) throw badRequest()

  const content = await PoetryService.findById(params.id)
  return Utils.jsonit({ content })
}

export async function search(ctx: ApiContext) {
  const params = makeProp(ctx.data, {
    keyword: types.string().isRequired(),
  })
  if (!params) throw badRequest()

  const authorDocs = await AuthorService.list({
    name: RegExp(`.*${params.keyword}.*`),
    count: { $gt: 0 },
  })
  const authors = authorDocs.map((item) => item.toObject())

  const poetrys = await PoetryService.list({
    $or: [
      { title: RegExp(`.*${params.keyword}.*`) },
      { paragraphs: RegExp(`.*${params.keyword}.*`) },
    ],
  })

  return Utils.jsonit({ authors, poetrys })
}

export async function readEnd(ctx: ApiContext) {
  const params = makeProp(ctx.data, {
    uid: types.number().isRequired(),
    hid: types.number().isRequired(),
    duration: types.number().isRequired(),
  })
  if (!params) throw badRequest()

  const content = await MineService.readEnd(params.uid, params.hid, params.duration)
  return Utils.jsonit({ content })
}
