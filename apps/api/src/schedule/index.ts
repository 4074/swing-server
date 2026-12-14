import schedule, { type Job } from 'node-schedule'
import moment from 'moment'
import { FakeService, HomeService } from '@swing/core/services'
import log from '@swing/core/utils/logger'

/**
 * Port of `src/schedule.js`.
 *
 * Jobs are the same as the original:
 *  - 05:15 / 17:15 daily: build the "五时一刻" (朝 / 夕) home card
 *  - Sunday 23:59: weekly reading rank
 *  - 12:00 / 20:00 daily: hot post card
 *  - every 10 minutes: weibo crawler
 *  - every 11 minutes: fake likes/comments
 */
let jobs: Job[] = []

const logger = {
  schedule(name: string, fn: () => Promise<unknown>) {
    return schedule.scheduleJob(name, () => {
      fn().catch((error) => {
        console.error(`[schedule] job "${name}" failed:`, error)
      })
    })
  },
}

async function createKr(mode: string): Promise<void> {
  const startedAt = Date.now()
  const date = moment().utcOffset(8)
  const dateid = date.year() * 10000 + (date.month() + 1) * 100 + date.date()
  const result = await HomeService.ensureScheduledKr(mode, dateid)

  const url = 'schedule/createKr'
  await log(url, Date.now() - startedAt, url, { params: { mode, dateid }, result }, result ? 'info' : 'error')
}

async function crawlWeibo(): Promise<void> {
  const { default: weibo } = await import('../../../../scripts/crawlers/weibo')
  await weibo()
}

export function start(): void {
  console.info('[schedule] starting cron jobs')
  jobs = [
    logger.schedule('15 5 * * *', () => createKr('朝')),
    logger.schedule('15 17 * * *', () => createKr('夕')),
    logger.schedule('59 23 * * 0', () => HomeService.createReadRank()),
    logger.schedule('0 12 * * *', () => HomeService.createHotPost(14)),
    logger.schedule('0 20 * * *', () => HomeService.createHotPost(8)),
    logger.schedule('*/10 * * * *', () => crawlWeibo()),
    logger.schedule('*/11 * * * *', () => FakeService.addLikeAndComment()),
  ]
}

export function stop(): void {
  for (const job of jobs) {
    job.cancel()
  }
  jobs = []
}

const scheduleService = { start, stop }

export default scheduleService
