import fs from 'node:fs'
import sharp from 'sharp'
import { NotifyService, PostService } from '@/server/services'
import Utils from '@/server/utils/utils'
import { upload as uploadToCos, type CosUploadResult } from '@/server/utils/cos'
import { badRequest } from '@/server/api/response'
import { makeProp, types } from '@/server/api/validation'
import type { ApiContext } from '@/server/api/types'

/** Post a notification failure to the log without failing the request. */
function logNotifyFailure(action: string): (error: unknown) => void {
  return (error: unknown) => {
    console.error(`[post] ${action} failed:`, error)
  }
}

export async function list(ctx: ApiContext) {
  const params = makeProp(ctx.data, {
    keyword: types.string(),
    uid: types.number(),
    reason: types.string(),
    beforeDate: types.number(),
    afterDate: types.number(),
  })
  if (!params) throw badRequest()

  const option: PostService.PostFindParams = {
    local: false,
    status: 1,
    reason: params.reason,
    beforeDate: params.beforeDate,
    afterDate: params.afterDate,
  }
  if (params.uid) {
    option.uid = params.uid
  }
  const items = await PostService.find(option)
  return Utils.jsonit({ list: items })
}

export async function detail(ctx: ApiContext) {
  const params = makeProp(ctx.data, {
    id: types.number().isRequired(),
  })
  if (!params) throw badRequest()

  const post = await PostService.findOne(params.id, true)
  return Utils.jsonit({ post })
}

export async function create(ctx: ApiContext) {
  const params = makeProp(ctx.data, {
    uid: types.number().isRequired(),
    date: types.number().isRequired(),
    content: types.string(),
    pid: types.string(),
    thumbnails: types.array(),
    images: types.array(),
    imageSizes: types.array(),
  })
  if (!params || !ctx.user) throw badRequest()

  const created = await PostService.create({
    uid: params.uid,
    content: params.content,
    date: params.date,
    thumbnails: params.thumbnails as string[] | undefined,
    images: params.images as string[] | undefined,
    imageSizes: params.imageSizes as PostService.PostCreateParams['imageSizes'],
    pid: params.pid,
  })

  if (created) {
    void NotifyService.createNotifySubscription(params.uid, created.id, 'post', 'like').catch(
      logNotifyFailure('createNotifySubscription(like)')
    )
    void NotifyService.createNotifySubscription(
      params.uid,
      created.id,
      'post',
      'comment'
    ).catch(logNotifyFailure('createNotifySubscription(comment)'))

    const post = await PostService.findOne(created.id, true)

    const userPostCount = await PostService.count(params.uid)
    const json = Utils.jsonit({ post }) as ApiEnvelopeWithEvaluate
    if (userPostCount === 1) {
      json.evaluate = true
    }

    return json
  }

  return undefined
}

/** `jsonit` envelope plus the legacy top-level `evaluate` flag. */
type ApiEnvelopeWithEvaluate = ReturnType<typeof Utils.jsonit> & {
  evaluate?: boolean
}

export async function upload(ctx: ApiContext) {
  const params = makeProp(JSON.parse(ctx.data), {
    id: types.number().isRequired(),
  })
  if (!params || !ctx.user) throw badRequest()

  const images: string[] = []
  const thumbnails: string[] = []

  const tasks: Array<Promise<unknown>> = []
  const pathToRemove: string[] = []
  for (const item of ctx.files) {
    const nameParts = item.path.split('/')
    const filetype = 'jpeg'
    const name = (nameParts[nameParts.length - 1] as string).replace('upload_', '')

    const filename = 'post/' + name + '-default.' + filetype
    const thumbname = 'post/' + name + '-thumbnail.' + filetype
    const thumbpath = item.path + '-thumbnail.' + filetype

    pathToRemove.push(item.path)
    pathToRemove.push(thumbpath)

    // sharp 0.35 removed the deprecated `.max()` shorthand; `fit: 'inside'` is
    // its documented replacement (preserve aspect ratio, never exceed 300x300).
    await sharp(item.path)
      .resize(300, 300, { fit: 'inside' })
      .toFormat('jpeg')
      .toFile(thumbpath)

    tasks.push(uploadToCos(filename, item.path))
    tasks.push(uploadToCos(thumbname, thumbpath))

    thumbnails.push(thumbname)
    images.push(filename)
  }

  const uploadResult = (await Promise.all(tasks)) as CosUploadResult[]
  const post = await PostService.findOne(params.id)
  if (!post) throw new Error('post not found')
  post.local = false

  if (tasks.length) {
    if (Array.isArray(uploadResult) && uploadResult[0].statusCode === 200) {
      for (const item of pathToRemove) {
        fs.unlink(item, () => {})
      }
      const prefix = 'https://' + uploadResult[0].Location.split('/')[0] + '/'
      post.thumbnails = thumbnails.map((i) => prefix + i)
      post.images = images.map((i) => prefix + i)

      let result: Awaited<ReturnType<typeof PostService.findOne>> = await post.save()
      if (result) {
        result = await PostService.findOne(result.id, true)
      }
      return Utils.jsonit({ post: result })
    }
    return Utils.jsonit(false)
  }

  let result: Awaited<ReturnType<typeof PostService.findOne>> = await post.save()
  if (result) {
    result = await PostService.findOne(result.id, true)
  }
  return Utils.jsonit({ post: result })
}

export async function like(ctx: ApiContext) {
  const params = makeProp(ctx.data, {
    uid: types.number().isRequired(),
    id: types.number().isRequired(),
    like: types.bool().isRequired(),
    time: types.number().isRequired(),
  })
  if (!params) throw badRequest()

  let result
  if (params.like) {
    result = await PostService.addLike(params)

    if (result) {
      const post = await PostService.findOne(params.id)
      if (post && post.uid != params.uid) {
        void NotifyService.createNotify(params.uid, 2, params.id, 'post', 'like').catch(
          logNotifyFailure('createNotify(like)')
        )
      }
    }
  } else {
    result = await PostService.removeLike(params)
  }

  return Utils.jsonit(result)
}

export async function remove(ctx: ApiContext) {
  const params = makeProp(ctx.data, {
    uid: types.number().isRequired(),
    id: types.number().isRequired(),
  })
  if (!params) throw badRequest()

  const result = await PostService.remove(params)
  return Utils.jsonit(result)
}

export async function comment(ctx: ApiContext) {
  const params = makeProp(ctx.data, {
    uid: types.number().isRequired(),
    rid: types.string().isRequired(),
    content: types.string().isRequired(),
    time: types.number().isRequired(),
    cid: types.number().isRequired(),
    reply: types.number().isRequired(),
  })
  if (!params || !ctx.user) throw badRequest()

  const added = await PostService.addComment(params)
  const result = Array.isArray(added) ? { comment: added[0] } : false
  if (result) {
    const post = await PostService.findOne(Number(params.rid))
    if (post && post.uid != params.uid) {
      void NotifyService.createNotify(params.uid, 2, Number(params.rid), 'post', 'comment').catch(
        logNotifyFailure('createNotify(comment)')
      )
    }
  }
  return Utils.jsonit(result)
}

export async function loadComments(ctx: ApiContext) {
  const params = makeProp(ctx.data, {
    id: types.number().isRequired(),
    lastId: types.number(),
  })
  if (!params) throw badRequest()

  const step = 10
  let comments: PostService.CommentOutput[] = []
  let hasMore = false
  let lastId = 0

  const result = await PostService.findOne(params.id)
  if (result) {
    const cids: number[] = []

    const commentIds = result.toObject().comments.reverse()

    let start = params.lastId ? -1 : 0
    for (const i of commentIds) {
      if (start >= 0) {
        cids.push(i)
        start += 1
        if (start > step) {
          lastId = i
          hasMore = true
          break
        }
      } else {
        if (i == params.lastId) {
          start = 0
        }
      }
    }

    comments = await PostService.appendCommentsInfo(cids)
  }
  return Utils.jsonit({ comments, hasMore, lastId })
}

export async function view(ctx: ApiContext) {
  const params = makeProp(ctx.data, {
    id: types.number().isRequired(),
  })
  if (!params) throw badRequest()

  const result = await PostService.addViewCount(params)
  return Utils.jsonit(result)
}
