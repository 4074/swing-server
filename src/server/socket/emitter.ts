/**
 * Realtime bridge between HTTP handlers and the Socket.IO server.
 *
 * The API route handlers import only this module, so they can run under plain
 * `next dev` / `next start` (where no Socket.IO server exists) without pulling
 * `socket.io` into the Next.js bundle. When the custom server (`server.ts`)
 * starts, it registers a real emitter; otherwise every call is a no-op.
 */
export interface SocketEmitter {
  sendBadge(uid: number): Promise<void> | void
  sendChatMessage(uid: number, cid: number, message: unknown): void
}

declare global {
  // eslint-disable-next-line no-var
  var __yardSocketEmitter: SocketEmitter | undefined
}

export function setSocketEmitter(emitter: SocketEmitter | undefined): void {
  globalThis.__yardSocketEmitter = emitter
}

export function getSocketEmitter(): SocketEmitter | undefined {
  return globalThis.__yardSocketEmitter
}

/** Recompute and push the "badge" counters for a user. Never throws. */
export async function sendBadge(uid: number): Promise<void> {
  try {
    await getSocketEmitter()?.sendBadge(uid)
  } catch (error) {
    console.error('[socket] sendBadge failed:', error)
  }
}

/** Push a chat message to the receiver. Never throws. */
export function sendChatMessage(uid: number, cid: number, message: unknown): void {
  try {
    getSocketEmitter()?.sendChatMessage(uid, cid, message)
  } catch (error) {
    console.error('[socket] sendChatMessage failed:', error)
  }
}
