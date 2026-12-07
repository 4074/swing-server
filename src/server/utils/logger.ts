import { Log } from '../models'

/**
 * Insert a log entry into the `log` collection (port of `src/tools/log.js`).
 *
 * Logging must never break a request, so every failure is swallowed after
 * being reported to the console.
 */
export async function log(
  url: string,
  duration = 0,
  name: string,
  data: Record<string, unknown> = {},
  level = 'info',
  time: Date = new Date()
): Promise<InstanceType<typeof Log> | null> {
  try {
    return await Log.create({
      url,
      level,
      name,
      data,
      time,
      duration,
    })
  } catch (error) {
    console.error('[logger] failed to write log:', error)
    return null
  }
}

export interface RequestLogHandle {
  /** Persist the request duration once the response has been produced. */
  finish(duration?: number): void
}

/**
 * Port of `LogMiddleware`: write a "request" row when the request starts and
 * patch `duration` on the same row after it has been handled.
 */
export function createRequestLog(
  url: string,
  params: Record<string, unknown>
): RequestLogHandle {
  const start = Date.now()
  const pending = log(url, 0, 'request', params)

  return {
    finish(duration = Date.now() - start): void {
      void pending.then(async (entry) => {
        if (!entry) return
        try {
          entry.duration = duration
          await entry.save()
        } catch (error) {
          console.error('[logger] failed to update request duration:', error)
        }
      })
    },
  }
}

export default log
