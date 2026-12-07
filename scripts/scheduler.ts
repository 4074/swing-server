/**
 * Standalone scheduler entrypoint (`pnpm scheduler`).
 *
 * Runs the same node-schedule jobs as the original Koa server; the job table
 * lives in `src/server/schedule/index.ts`:
 *  - 05:15 / 17:15 daily: build the "五时一刻" (朝 / 夕) home card
 *  - Sunday 23:59: weekly reading rank
 *  - 12:00 / 20:00 daily: hot post card
 *  - every 10 minutes: weibo crawler
 *  - every 11 minutes: fake likes/comments
 *
 * The custom Next.js server (`server.ts`) can also start the scheduler through
 * `SCHEDULE_ENABLED=true`, but production should run this separate process so
 * cron jobs are not tied to the web server lifecycle.
 *
 * `src/server/config.ts` loads `.env.local` / `.env` itself, so no explicit
 * `loadEnv()` call is needed here.
 */
import '@/server/env'
import { connectDB, disconnectDB } from '@/server/db'
import schedule from '@/server/schedule'

let shuttingDown = false

async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return
  shuttingDown = true

  console.info(`[scheduler] received ${signal}, stopping cron jobs`)
  schedule.stop()
  await disconnectDB().catch(() => undefined)
  process.exit(0)
}

async function main(): Promise<void> {
  await connectDB()
  schedule.start()

  process.on('SIGINT', () => void shutdown('SIGINT'))
  process.on('SIGTERM', () => void shutdown('SIGTERM'))

  console.info('[scheduler] running; press Ctrl+C to stop')
  // NOTE: do NOT call process.exit() after this point — the scheduled jobs keep
  // the node-schedule timers alive, and the process stays up until a signal.
}

main().catch(async (error) => {
  const message = error instanceof Error ? error.message : String(error)
  console.error(`[scheduler] failed to start: ${message}`)
  await disconnectDB().catch(() => undefined)
  process.exit(1)
})
