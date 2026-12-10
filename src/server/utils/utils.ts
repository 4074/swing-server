import crypto from 'node:crypto'
import moment from 'moment'

const escapeMap: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#x27;',
  '`': '&#x60;',
}

function getUnescapeMap(): Record<string, string> {
  const result: Record<string, string> = {}
  for (const key of Object.keys(escapeMap)) {
    result[escapeMap[key]] = key
  }
  return result
}

function createEscaper(map: Record<string, string>) {
  const escaper = (match: string): string => map[match]
  const source = '(?:' + Object.keys(map).join('|') + ')'
  const testRegexp = RegExp(source)
  const replaceRegexp = RegExp(source, 'g')
  return function escapeString(input: unknown): string {
    const string = input == null ? '' : '' + input
    return testRegexp.test(string) ? string.replace(replaceRegexp, escaper) : string
  }
}

export interface ApiEnvelope<T = unknown> {
  status: boolean
  message: string
  data: T
}

/** Minimal request context used by version-aware helpers. */
export interface VersionAware {
  version?: string
}

/**
 * Port of the original `src/utils/utils.js`.
 *
 * Kept as a class with static helpers so the ported services stay close to the
 * original code, but all methods are fully typed.
 */
export default class Utils {
  /**
   * Builds the standard `{ status, message, data }` API envelope.
   *
   * Supports the legacy call styles:
   *  - `jsonit()`                       -> `{ status: true, message: '操作成功', data: null }`
   *  - `jsonit(data)`                   -> `{ status: true, data }`
   *  - `jsonit(false, 'error message')` -> `{ status: false, message }`
   *  - `jsonit(true, { message })`      -> `{ status: true, data: { message } }`
   */
  static jsonit(): ApiEnvelope<null>
  static jsonit(data: unknown): ApiEnvelope<unknown>
  static jsonit(status: boolean, message?: string, data?: unknown): ApiEnvelope<unknown>
  static jsonit(status: boolean, data: unknown): ApiEnvelope<unknown>
  static jsonit(
    statusOrData: unknown = true,
    messageOrData: unknown = '操作成功',
    data: unknown = null
  ): ApiEnvelope<unknown> {
    if (typeof statusOrData !== 'boolean') {
      return { status: true, message: '操作成功', data: statusOrData ?? null }
    }

    if (typeof messageOrData === 'string') {
      return { status: statusOrData, message: messageOrData, data }
    }

    return { status: statusOrData, message: '操作成功', data: messageOrData ?? null }
  }

  static md5(value: unknown): string {
    const input = typeof value === 'object' ? JSON.stringify(value) : String(value)
    return crypto.createHash('md5').update(input).digest('hex')
  }

  static dynastys = ['先秦', '两汉', '魏晋', '南北', '隋', '唐', '五代', '宋', '金', '元', '明', '清']

  static randomSort<T>(source: T[]): T[] {
    return source
      .map((item) => ({ index: Math.random(), data: item }))
      .sort((a, b) => (a.index <= b.index ? -1 : 1))
      .map((item) => item.data)
  }

  static pushData<T extends Record<string, unknown>>(
    source: Record<string, unknown>,
    target: T,
    keys: string | string[],
    split = ' '
  ): T {
    const list = typeof keys === 'string' ? keys.split(split) : keys
    for (const key of list) {
      ;(target as Record<string, unknown>)[key] = source[key]
    }
    return target
  }

  static writeWithKeys(
    target: Record<string, unknown>,
    source: Record<string, unknown>,
    keys: string[]
  ): Record<string, unknown> {
    for (const key of keys) {
      target[key] = source[key]
    }
    return target
  }

  static writeWithModel(
    target: Record<string, unknown>,
    source: Record<string, unknown>,
    model: { schema: { obj: Record<string, unknown> } }
  ): Record<string, unknown> {
    return this.writeWithKeys(target, source, Object.keys(model.schema.obj))
  }

  static formatErrorMessage(error: { message?: string; name?: string }): string {
    let message = error.message ?? String(error)
    if (error.name === 'ValidationError') {
      const parts = message.split(' ')
      message = parts[parts.length - 1] ?? message
    }
    return message
  }

  static getRandomString(length = 8): string {
    const chars = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'
    let result = ''
    for (let i = length; i > 0; --i) {
      result += chars[Math.floor(Math.random() * chars.length)]
    }
    return result
  }

  /** Original name was `createQureyString` (typo kept out of the rewrite). */
  static createQueryString(query: Record<string, string | number>): string {
    const result: string[] = []
    for (const key of Object.keys(query)) {
      result.push(key + '=' + query[key])
    }
    return encodeURI(result.join('&'))
  }

  static getWeekStartTime(): number {
    const now = new Date()
    let weekday = now.getDay()
    weekday = weekday === 0 ? 6 : weekday - 1
    return new Date(
      moment(now.getTime() - 3600 * 1000 * 24 * weekday).format('YYYY-MM-DD 00:00:00')
    ).getTime()
  }

  static agoToTime(source: string): number {
    const now = new Date()
    let time = now.getTime()
    if (source.indexOf('刚刚') >= 0) {
      time -= 30 * 1000
    } else if (source.indexOf('分钟前') >= 0) {
      time -= parseInt(source.replace('分钟前', '')) * 60 * 1000
    } else if (source.indexOf('小时前') >= 0) {
      time -= parseInt(source.replace('小时前', '')) * 3600 * 1000
    } else if (source.indexOf('昨天') >= 0) {
      const value = source.replace('昨天 ', '')
      const parts = value.split(':')
      time -= (now.getHours() + (24 - parseInt(parts[0]))) * 3600 * 1000
      time -= (now.getMinutes() + (24 - parseInt(parts[1]))) * 60 * 1000
    } else if (source.indexOf('-') >= 0) {
      let date = source
      if (date.length === 5) {
        date = now.getFullYear() + '-' + date
      }
      time = new Date(date).getTime()
    } else if (source) {
      time = new Date(source).getTime()
    } else {
      time = 0
    }

    return time
  }

  static isVersionGreaterWithCtx(ctx: VersionAware, compare: string): boolean {
    return Boolean(ctx.version && this.isVersionGreater(ctx.version, compare))
  }

  static isVersionGreater(current: string, compare: string): boolean {
    const currentParts = current.split('.')
    const compareParts = compare.split('.')

    let i = 0
    while (i < currentParts.length) {
      const cur = parseInt(currentParts[i])
      const com = parseInt(compareParts[i]) || 0
      if (cur > com) {
        return true
      } else if (cur < com) {
        return false
      } else {
        i++
      }
    }

    return false
  }

  static escape = createEscaper(escapeMap)
  static unescape = createEscaper(getUnescapeMap())

  /** 二十四节气 for the given day (undefined when not a solar term day). */
  static getTerm(date: Date): string | undefined {
    const year = date.getFullYear()
    const term = [
      '小寒',
      '大寒',
      '立春',
      '雨水',
      '惊蛰',
      '春分',
      '清明',
      '谷雨',
      '立夏',
      '小满',
      '芒种',
      '夏至',
      '小暑',
      '大暑',
      '立秋',
      '处暑',
      '白露',
      '秋分',
      '寒露',
      '霜降',
      '立冬',
      '小雪',
      '大雪',
      '冬至',
    ]
    const termInfo = [
      0, 21208, 42467, 63836, 85337, 107014, 128867, 150921, 173149, 195551, 218072, 240693,
      263343, 285989, 308563, 331033, 353350, 375494, 397447, 419210, 440795, 462224, 483532,
      504758,
    ]
    const termInYear: Record<string, Date> = {}
    for (let i = 0; i < term.length; i++) {
      termInYear[term[i]] = new Date(
        31556925974.7 * (year - 1900) + termInfo[i] * 60000 + Date.UTC(1900, 0, 6, 2, 5)
      )
    }

    for (const key of Object.keys(termInYear)) {
      const item = termInYear[key]
      if (
        date.getFullYear() === item.getFullYear() &&
        date.getMonth() === item.getMonth() &&
        date.getDate() === item.getDate()
      ) {
        return key
      }
    }

    return undefined
  }
}
