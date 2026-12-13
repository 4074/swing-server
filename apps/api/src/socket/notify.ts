import type { Namespace, Socket } from 'socket.io'
import { ChatService, NotifyService } from '@swing/core/services'
import type { SocketEmitter } from '@swing/core/socket/emitter'

/**
 * Port of `src/socket/notify.js`.
 *
 * Keeps the exact event names (`online`, `offline`, `trigger`, `badge`,
 * `chat-message-send-<cid>`) and payload shapes used by the mobile client.
 */
export function createSocketEmitter(io: Namespace): SocketEmitter {
  const sockets: Record<number, string> = {}

  function setSocket(data: { uid?: number }, socket: Socket): void {
    if (data.uid) {
      sockets[data.uid] = socket.id
    }
  }

  function unsetSocket(data: { uid?: number }): void {
    if (data.uid) {
      delete sockets[data.uid]
    }
  }

  async function sendBadgeToUser(uid: number): Promise<void> {
    const sid = sockets[uid]
    if (!sid) return

    let notify = await NotifyService.findUserNotify(uid, true)
    const chat = await ChatService.getUnreadMessageCount(uid)
    notify += chat

    io.to(sid).emit('badge', { mine: { notify } })
  }

  io.on('connection', (socket) => {
    socket.on('online', (data: { uid?: number }) => {
      console.info('[socket] online', data)
      setSocket(data, socket)
    })

    socket.on('offline', (data: { uid?: number }) => {
      console.info('[socket] offline', data)
      unsetSocket(data)
    })

    socket.on('trigger', (name: string, data: { uid?: number }) => {
      if (data?.uid && name === 'badge') {
        void sendBadgeToUser(data.uid)
      }
    })

    socket.on('disconnect', () => {
      for (const [uid, sid] of Object.entries(sockets)) {
        if (sid === socket.id) {
          delete sockets[Number(uid)]
        }
      }
    })
  })

  return {
    sendBadge: sendBadgeToUser,
    sendChatMessage(uid: number, cid: number, message: unknown): void {
      const sid = sockets[uid]
      if (!sid) return
      io.to(sid).emit('chat-message-send-' + cid, message)
    },
  }
}

export default createSocketEmitter
