/**
 * Create (or ensure) a "五时一刻" `HomeCard` (`home_card`, type: `kr`).
 *
 * Without `--title`/`--author`/`--content`, ensures a card exists for the target
 * `(mode, dateid)` slot (falling back to auto-selection if none is scheduled).
 * With explicit poem options, creates a scheduled (or current) `kr` card directly.
 *
 * Usage:
 *   pnpm create:kr
 *   pnpm create:kr --mode 夕 --dateid 20261214
 *   pnpm create:kr --mode 夕 --title 静夜思 --author 李白 \
 *     --content "床前明月光，疑是地上霜" --dateid 2026-12-20 \
 *     --side left --color-background "#EEE6D4" --color-text "#242424" --image "https://example.com/bg.jpg"
 */
import '@swing/core/env'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import moment from 'moment'
import { KR_SIDES, normalizeHexColor, type KrColor, type KrSide } from '@swing/shared'
import { connectDB, disconnectDB } from '@swing/core/db'
import { HomeService } from '@swing/core/services'
import type { HomeKrParams } from '@swing/core/services/home'

const VALID_MODES = new Set(['朝', '夕'])
const VALID_SIDES = new Set<string>(KR_SIDES)

export const USAGE = `Usage:
  pnpm create:kr [--mode <朝|夕>] [--dateid <YYYYMMDD|YYYY-MM-DD>]
  pnpm create:kr --mode <朝|夕> --title <title> --author <author> --content <lines> --dateid <YYYYMMDD|YYYY-MM-DD> [--image <url>] [--side <left|right>] [--color-background <#RRGGBB>] [--color-text <#RRGGBB>]

Options:
  -m, --mode              Card mode: 朝 or 夕 (default: 夕 after 12:00 UTC+8, otherwise 朝)
  -d, --dateid            Target date as YYYYMMDD or YYYY-MM-DD (default: today in UTC+8)
  -t, --title             Poem title, e.g. 静夜思 (optional; enables manual card creation)
  -a, --author            Poem author, e.g. 李白
  -c, --content           Poem lines: delimited string, JSON array, or repeated -c flags
  -i, --image             Optional background image URL
  -s, --side              Optional label alignment on iOS Kr card: left or right (default: right)
      --color-background  Optional Home page hex background color, e.g. #EEE6D4
      --color-text        Optional hex text color for content and author labels, e.g. #242424
  -h, --help              Show this help message`

export type ParseCreateKrResult =
  | { help: true }
  | { help: false; auto: true; mode: string; dateid: number }
  | { help: false; auto: false; params: HomeKrParams }

function parseContent(rawValues: string[]): string[] {
  const lines: string[] = []

  for (const raw of rawValues) {
    const trimmed = raw.trim()
    if (!trimmed) continue

    if (trimmed.startsWith('[')) {
      try {
        const parsed: unknown = JSON.parse(trimmed)
        if (!Array.isArray(parsed) || !parsed.every((item) => typeof item === 'string')) {
          throw new Error('--content JSON value must be an array of strings')
        }
        for (const item of parsed) {
          const line = item.trim()
          if (line) lines.push(line)
        }
        continue
      } catch (error) {
        if (error instanceof SyntaxError) {
          throw new Error(`Invalid JSON in --content: ${error.message}`, { cause: error })
        }
        throw error
      }
    }

    for (const part of trimmed.split(/[\n|，,。；;？！?!]+/)) {
      const line = part.trim()
      if (line) lines.push(line)
    }
  }

  return lines
}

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
      title: { type: 'string', short: 't' },
      author: { type: 'string', short: 'a' },
      content: { type: 'string', short: 'c', multiple: true },
      image: { type: 'string', short: 'i' },
      side: { type: 'string', short: 's' },
      'color-background': { type: 'string' },
      'color-text': { type: 'string' },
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

  const hasManualFields =
    values.title !== undefined ||
    values.author !== undefined ||
    (values.content && values.content.length > 0) ||
    values.image !== undefined ||
    values.side !== undefined ||
    values['color-background'] !== undefined ||
    values['color-text'] !== undefined

  if (!hasManualFields) {
    return { help: false, auto: true, mode, dateid }
  }

  const title = values.title?.trim() ?? ''
  if (!title) throw new Error('Missing required --title.')

  const author = values.author?.trim() ?? ''
  if (!author) throw new Error('Missing required --author.')

  const content = parseContent(values.content ?? [])
  if (content.length === 0) throw new Error('Missing required --content.')

  const image = values.image?.trim() || undefined

  let side: KrSide | undefined
  if (values.side !== undefined) {
    const normalizedSide = values.side.trim().toLowerCase()
    if (!VALID_SIDES.has(normalizedSide)) {
      throw new Error(`Invalid --side "${values.side}". Expected "left" or "right".`)
    }
    side = normalizedSide as KrSide
  }

  const color: KrColor = {}
  if (values['color-background'] !== undefined) {
    const normalizedBg = normalizeHexColor(values['color-background'])
    if (normalizedBg === null) {
      throw new Error(
        `Invalid --color-background "${values['color-background']}". Expected a 6-digit hex color like #EEE6D4.`
      )
    }
    if (normalizedBg) color.background = normalizedBg
  }
  if (values['color-text'] !== undefined) {
    const normalizedText = normalizeHexColor(values['color-text'])
    if (normalizedText === null) {
      throw new Error(
        `Invalid --color-text "${values['color-text']}". Expected a 6-digit hex color like #242424.`
      )
    }
    if (normalizedText) color.text = normalizedText
  }

  return {
    help: false,
    auto: false,
    params: {
      mode,
      title,
      author,
      content,
      dateid,
      ...(image ? { image } : {}),
      ...(side ? { side } : {}),
      ...(color.background || color.text ? { color } : {}),
    },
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
    const created = parsed.auto
      ? await HomeService.ensureScheduledKr(parsed.mode, parsed.dateid)
      : await HomeService.createKr(parsed.params)
    if (!created) {
      throw new Error('Failed to create HomeCard')
    }
    console.info('[create:kr] HomeCard:', JSON.stringify(created.toObject(), null, 2))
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
