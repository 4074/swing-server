import type { RouteTable } from '../types'
import * as ChatController from '@/server/controllers/chat'

/** Ported from `src/routers/chat.js`. */
const routes: RouteTable = {
  'chat/list': { POST: ChatController.list },
  'chat/detail': { POST: ChatController.detail },
  'chat/send': { POST: ChatController.send },
  'chat/read': { POST: ChatController.read },
}

export default routes
