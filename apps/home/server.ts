/**
 * HTTP entrypoint for @swing/home (Hono + @hono/node-server).
 *
 *   pnpm dev:home                    # development with watch reload (tsx watch)
 *   pnpm build:home && pnpm start:home  # production build (apps/home/dist/server.js)
 *
 * HOME_PORT defaults to 3001.
 */
import type { Server as HttpServer } from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createAdaptorServer } from '@hono/node-server'
import { createApp } from './src/app'

const CURRENT_DIR = path.dirname(fileURLToPath(import.meta.url))
const ENV_ROOTS = [
  path.resolve(CURRENT_DIR, '../..'),
  path.resolve(CURRENT_DIR, '../../..'),
  process.cwd(),
]

for (const root of ENV_ROOTS) {
  for (const file of ['.env.local', '.env']) {
    try {
      process.loadEnvFile?.(path.join(root, file))
    } catch {
      // Ignore missing env files; explicit environment variables and defaults still apply.
    }
  }
}

function parsePort(raw: string | undefined, fallback: number): number {
  const value = Number(raw)
  return Number.isInteger(value) && value > 0 && value <= 65535 ? value : fallback
}

function isWildcardHost(host: string): boolean {
  return host === '0.0.0.0' || host === '::' || host === ''
}

function getLocalNetworkIPs(): string[] {
  const interfaces = os.networkInterfaces()
  const ips: string[] = []
  for (const entries of Object.values(interfaces)) {
    for (const entry of entries ?? []) {
      if (entry.family === 'IPv4' && !entry.internal) {
        ips.push(entry.address)
      }
    }
  }
  return ips
}

const port = parsePort(process.env.HOME_PORT, 3001)
const hostname = process.env.HOST?.trim() || '0.0.0.0'

function main(): void {
  const app = createApp()
  const server = createAdaptorServer({ fetch: app.fetch }) as HttpServer

  server.listen(port, hostname, () => {
    const envName = process.env.NODE_ENV ?? 'development'
    if (isWildcardHost(hostname)) {
      const lanIPs = getLocalNetworkIPs()
      console.info(`> swing-home ready (env=${envName})`)
      console.info(`  - Local:   http://localhost:${port}`)
      if (lanIPs.length > 0) {
        for (const ip of lanIPs) {
          console.info(`  - Network: http://${ip}:${port}`)
        }
      } else {
        console.info(`  - Network: http://${hostname}:${port}`)
      }
    } else {
      console.info(`> swing-home ready on http://${hostname}:${port} (env=${envName})`)
    }
  })

  let shuttingDown = false
  const shutdown = (signal: string): void => {
    if (shuttingDown) return
    shuttingDown = true
    console.info(`[home] received ${signal}, shutting down`)
    server.close(() => {
      process.exit(0)
    })
  }

  process.on('SIGINT', () => shutdown('SIGINT'))
  process.on('SIGTERM', () => shutdown('SIGTERM'))
}

main()
