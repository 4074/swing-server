/**
 * Create a "五时一刻" home card (`home_card`, type: `kr`) from `home_kr_pre`
 * (falling back to auto-selection if no matching pre-entry exists).
 *
 * Usage:
 *   pnpm create:kr
 *   pnpm create:kr --mode 夕 --dateid 20261214
 *   pnpm create:kr -m 朝 -d 2026-12-15
 */
import '@swing/core/env'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import moment from 'moment'
import { connectDB, disconnectDB } from '@swing/core/db'
import { HomeService } from '@swing/core/services'

const VALID_MODES = new Set(['朝', '夕'])

export const USAGE = `Usage:
  pnpm create:kr [--mode <朝|夕>] [--dateid <YYYYMMDD|YYYY-MM-DD>]

Options:
  -m, --mode     Card mode: 朝 or 夕 (default: 夕 after 12:00 UTC+8, otherwise 朝)
  -d, --dateid   Target date as YYYYMMDD or YYYY-MM-DD (default: today in UTC+8)
  -h, --help     Show this help message

Examples:
  pnpm create:kr
  pnpm create:kr --mode 夕 --dateid 20261214
  pnpm create:kr -m 朝 -d 2026-12-15`

export type ParseCreateKrResult =
  | { help: true }
  | { help: false; mode: string; dateid: number }

function parseDateId(raw: string): number {
  const normalized = raw.trim().replace(/-/g, '')
  if (!/^\d{8}$/.test(normalized) || !moment(normalized, 'YYYYMMDD', true).isValid()) {
    throw new Error(`Invalid --dateid "${raw}". Expected a valid date as YYYYMMDD or YYYY-MM-DD.`)
  }
  return Number(normalized)
}

export function parseCreateKrArgs(argv: string[], now: Date = new Date()): ParseCreateKrResult {
  const normalizedArgv = argv[0] === '--' ? argv.slice(1) : argv

  const { values } = parseArgs({
    args: normalizedArgv,
    options: {
      mode: { type: 'string', short: 'm' },
      dateid: { type: 'string', short: 'd' },
      help: { type: 'boolean', short: 'h' },
    },
    allowPositionals: false,
    strict: true,
  })

  if (values.help) {
    return { help: true }
  }

  const beijingNow = moment(now).utcOffset(8)
  const defaultMode = beijingNow.hour() > 12 ? '夕' : '朝'
  const defaultDateId =
    beijingNow.year() * 10000 + (beijingNow.month() + 1) * 100 + beijingNow.date()

  const mode = values.mode !== undefined ? values.mode.trim() : defaultMode
  if (!VALID_MODES.has(mode)) {
    throw new Error('Invalid --mode. Expected "朝" or "夕".')
  }

  const dateid = values.dateid !== undefined ? parseDateId(values.dateid) : defaultDateId

  return {
    help: false,
    mode,
    dateid,
  }
}

async function main(): Promise<void> {
  const parsed = parseCreateKrArgs(process.argv.slice(2))
  if (parsed.help) {
    console.info(USAGE)
    return
  }

  await connectDB()
  try {
    const created = await HomeService.createKrFromPre(parsed.mode, parsed.dateid)
    if (!created) {
      throw new Error(`Failed to create HomeCard for mode="${parsed.mode}", dateid=${parsed.dateid}`)
    }
    console.info('[create:kr] created HomeCard:', JSON.stringify(created.toObject(), null, 2))
  } finally {
    await disconnectDB().catch(() => undefined)
  }
}

const isDirectEntry =
  typeof process.argv[1] === 'string' &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))

if (isDirectEntry) {
  main()
    .then(() => process.exit(0))
    .catch((error) => {
      const message = error instanceof Error ? error.message : String(error)
      console.error(`[create:kr] failed: ${message}\n\n${USAGE}`)
      process.exit(1)
    })
}
