/**
 * HTTP + Socket.IO entrypoint for swing-server (Hono + @hono/node-server).
 *
 *   pnpm dev                  # development with watch reload (tsx watch)
 *   pnpm build && pnpm start  # production build (dist/server.js)
 *
 * PORT defaults to 4080 (the original Koa server port).
 */
import './src/server/env'

import type { Server as HttpServer } from 'node:http'
import { createAdaptorServer } from '@hono/node-server'
import { Server as SocketIOServer } from 'socket.io'
import { createApp } from './src/app'
import { config } from './src/server/config'
import { connectDB, disconnectDB } from './src/server/db'
import { createSocketEmitter } from './src/server/socket/notify'
import { setSocketEmitter } from './src/server/socket/emitter'
import schedule from './src/server/schedule'
import { getLocalNetworkIPs, isWildcardHost } from './src/server/utils/network'

const hostname = process.env.HOST?.trim() || '0.0.0.0'

async function main(): Promise<void> {
  const app = createApp()
  const server = createAdaptorServer({ fetch: app.fetch }) as HttpServer

  let io: SocketIOServer | undefined
  if (config.socket.enabled) {
    io = new SocketIOServer(server, {
      // Allow legacy Socket.IO v2 clients (the original server used v2).
      allowEIO3: true,
      cors: { origin: true, credentials: true },
    })
    setSocketEmitter(createSocketEmitter(io.of('/s/notify')))
  }

  try {
    await connectDB()
  } catch (error) {
    console.error('[server] MongoDB is not reachable at startup:', error)
  }

  if (config.schedule.enabled) {
    schedule.start()
  }

  server.listen(config.port, hostname, () => {
    const socketInfo = config.socket.enabled ? '/s/notify' : 'disabled'
    const envName = process.env.NODE_ENV ?? 'development'
    if (isWildcardHost(hostname)) {
      const lanIPs = getLocalNetworkIPs()
      console.info(`> swing-server ready (env=${envName}, socket.io=${socketInfo})`)
      console.info(`  - Local:   http://localhost:${config.port}`)
      if (lanIPs.length > 0) {
        for (const ip of lanIPs) {
          console.info(`  - Network: http://${ip}:${config.port}`)
        }
      } else {
        console.info(`  - Network: http://${hostname}:${config.port}`)
      }
    } else {
      console.info(
        `> swing-server ready on http://${hostname}:${config.port} (env=${envName}, socket.io=${socketInfo})`
      )
    }
  })

  let shuttingDown = false
  const shutdown = async (signal: string): Promise<void> => {
    if (shuttingDown) return
    shuttingDown = true

    console.info(`[server] received ${signal}, shutting down`)
    schedule.stop()
    setSocketEmitter(undefined)
    io?.close()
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
