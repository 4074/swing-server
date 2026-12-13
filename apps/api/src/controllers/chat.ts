import { ChatService } from '@swing/core/services'
import { sendBadge, sendChatMessage } from '@swing/core/socket/emitter'
import Utils from '@swing/core/utils/utils'
import { badRequest } from '@/api/response'
import { makeProp, types } from '@/api/validation'
import type { ApiContext } from '@/api/types'

export async function list(ctx: ApiContext) {
  const params = makeProp(ctx.data, {
    uid: types.number().isRequired(),
  })
  if (!params) throw badRequest()

  const chats = await ChatService.findChats(params.uid)
  return Utils.jsonit({ chats })
}

export async function detail(ctx: ApiContext) {
  const params = makeProp(ctx.data, {
    uid: types.number().isRequired(),
    partner: types.number().isRequired(),
  })
  if (!params) throw badRequest()

  const chat = await ChatService.findChat(params.uid, params.partner)
  return Utils.jsonit(chat)
}

export async function send(ctx: ApiContext) {
  const params = makeProp(ctx.data, {
    sender: types.number().isRequired(),
    receiver: types.number().isRequired(),
    content: types.string().isRequired(),
    date: types.number().isRequired(),
  })
  if (!params) throw badRequest()

  const result = await ChatService.createMessage(
    params.sender,
    params.receiver,
    params.content,
    params.date
  )

  if (result) {
    void sendBadge(params.receiver)
    sendChatMessage(result.receiver.id, result.cid, result)
    return Utils.jsonit(true, { message: result })
  }

  return Utils.jsonit(false)
}

export async function read(ctx: ApiContext) {
  const params = makeProp(ctx.data, {
    uid: types.number().isRequired(),
    cid: types.number().isRequired(),
    ids: types.array().isRequired(),
  })
  if (!params) throw badRequest()

  const result = await ChatService.readMessage(params.cid, params.ids as number[])
  if (result) {
    void sendBadge(params.uid)
  }
  return Utils.jsonit(result)
}
