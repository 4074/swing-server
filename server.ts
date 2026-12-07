/**
 * Optional custom server: Next.js + Socket.IO on the same port.
 *
 * The plain `next dev` / `next start` commands keep working; realtime features
 * (notification badges, chat push) only work when this server is used:
 *
 *   pnpm dev:realtime
 *   pnpm build && pnpm start:realtime
 *
 * PORT defaults to 4080 (the original Koa server port); set PORT=3000 to match
 * Next.js defaults.
 */
import './src/server/env'

import { createServer } from 'node:http'
import next from 'next'
import { Server as SocketIOServer } from 'socket.io'
import { config } from './src/server/config'
import { connectDB, disconnectDB } from './src/server/db'
import { createSocketEmitter } from './src/server/socket/notify'
import { setSocketEmitter } from './src/server/socket/emitter'
import schedule from './src/server/schedule'

const dev = process.env.NODE_ENV !== 'production'
const hostname = process.env.HOST ?? '0.0.0.0'

async function main(): Promise<void> {
  const app = next({
    dev,
    hostname,
    port: config.port,
    ...(dev ? { turbopack: true } : {}),
  })
  await app.prepare()
  const handle = app.getRequestHandler()

  const server = createServer((request, response) => {
    void handle(request, response)
  })

  const io = new SocketIOServer(server, {
    // Allow legacy Socket.IO v2 clients (the original server used v2).
    allowEIO3: true,
    cors: { origin: true, credentials: true },
  })
  setSocketEmitter(createSocketEmitter(io.of('/s/notify')))

  try {
    await connectDB()
  } catch (error) {
    console.error('[server] MongoDB is not reachable at startup:', error)
  }

  if (config.schedule.enabled) {
    schedule.start()
  }

  server.listen(config.port, hostname, () => {
    console.info(
      `> yard-server ready on http://${hostname}:${config.port} (dev=${dev}, socket.io=/s/notify)`
    )
  })

  const shutdown = async (signal: string): Promise<void> => {
    console.info(`[server] received ${signal}, shutting down`)
    schedule.stop()
    setSocketEmitter(undefined)
    io.close()
    server.close()
    await disconnectDB().catch(() => undefined)
    process.exit(0)
  }

  process.on('SIGINT', () => void shutdown('SIGINT'))
  process.on('SIGTERM', () => void shutdown('SIGTERM'))
}

main().catch((error) => {
  console.error('[server] failed to start:', error)
  process.exit(1)
})
