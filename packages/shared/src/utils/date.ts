/** Format a numeric `YYYYMMDD` dateid into `YYYY-MM-DD`. */
export function formatDateId(dateid: number | string | null | undefined): string {
  if (dateid == null) return ''
  const str = String(dateid).trim()
  if (!/^\d{8}$/.test(str)) return str
  return `${str.slice(0, 4)}-${str.slice(4, 6)}-${str.slice(6, 8)}`
}

/** Parse `YYYY-MM-DD`, `YYYY/MM/DD`, or `YYYYMMDD` into a numeric `YYYYMMDD` dateid. */
export function parseDateId(input: string | number): number | null {
  const digits = String(input).trim().replace(/[-/]/g, '')
  if (!/^\d{8}$/.test(digits)) return null
  const year = Number(digits.slice(0, 4))
  const month = Number(digits.slice(4, 6))
  const day = Number(digits.slice(6, 8))
  const check = new Date(Date.UTC(year, month - 1, day))
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() + 1 !== month ||
    check.getUTCDate() !== day
  ) {
    return null
  }
  return Number(digits)
}

/** Compute today's `YYYYMMDD` dateid in the given UTC offset (defaults to UTC+8). */
export function getTodayDateId(utcOffsetHours = 8, now: Date = new Date()): number {
  const shifted = new Date(now.getTime() + utcOffsetHours * 3600 * 1000)
  const y = shifted.getUTCFullYear()
  const m = shifted.getUTCMonth() + 1
  const d = shifted.getUTCDate()
  return y * 10000 + m * 100 + d
}

/**
 * Compute the UTC `Date` when a "五时一刻" (`kr`) card for `(dateid, mode)` goes live:
 *  - `朝`: 05:15:00 UTC+8
 *  - `夕`: 17:15:00 UTC+8
 */
export function computeKrPublishAt(dateid: number, mode: string, utcOffsetHours = 8): Date {
  const str = String(dateid).trim()
  if (!/^\d{8}$/.test(str)) {
    throw new Error(`Invalid dateid "${dateid}"`)
  }
  const year = Number(str.slice(0, 4))
  const month = Number(str.slice(4, 6))
  const day = Number(str.slice(6, 8))
  const hour = mode === '夕' ? 17 : 5
  const minute = 15
  const utcMs = Date.UTC(year, month - 1, day, hour - utcOffsetHours, minute, 0, 0)
  return new Date(utcMs)
}

/** Format a Date / ISO string / unix ms timestamp into a readable `YYYY-MM-DD HH:mm` string (UTC+8). */
export function formatDateTime(
  value: Date | string | number | null | undefined,
  utcOffsetHours = 8
): string {
  if (value == null || value === '' || value === 0) return '—'
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  const shifted = new Date(date.getTime() + utcOffsetHours * 3600 * 1000)
  const y = shifted.getUTCFullYear()
  const m = String(shifted.getUTCMonth() + 1).padStart(2, '0')
  const d = String(shifted.getUTCDate()).padStart(2, '0')
  const hh = String(shifted.getUTCHours()).padStart(2, '0')
  const mm = String(shifted.getUTCMinutes()).padStart(2, '0')
  return `${y}-${m}-${d} ${hh}:${mm}`
}
