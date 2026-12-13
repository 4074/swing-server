/**
 * Create a scheduled "五时一刻" pre-entry (`home_kr_pre`) from CLI arguments.
 *
 * Usage:
 *   pnpm create:krpre --mode 夕 --title 静夜思 --author 李白 \
 *     --content "床前明月光，疑是地上霜，举头望明月，低头思故乡" \
 *     --dateid 20261214 \
 *     --image "https://example.com/bg.jpg"
 *
 * Content can be passed as a delimited string, a JSON array, or repeated
 * `--content` flags. `--dateid` accepts `YYYYMMDD` or `YYYY-MM-DD`.
 */
import '@swing/core/env'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import moment from 'moment'
import { KR_SIDES, normalizeHexColor, type KrSide } from '@swing/shared'
import { connectDB, disconnectDB } from '@swing/core/db'
import { HomeService } from '@swing/core/services'
import type { HomeKrPreParams } from '@swing/core/services/home'

const VALID_MODES = new Set(['朝', '夕'])
const VALID_SIDES = new Set<string>(KR_SIDES)

export const USAGE = `Usage:
  pnpm create:krpre --mode <朝|夕> --title <title> --author <author> --content <lines> --dateid <YYYYMMDD|YYYY-MM-DD> [--image <url>] [--side <left|right>] [--color <#RRGGBB>]

Options:
  -m, --mode     Card mode: 朝 or 夕 (required)
  -t, --title    Poem title, e.g. 静夜思 (required)
  -a, --author   Poem author, e.g. 李白 (required)
  -c, --content  Poem lines: delimited string, JSON array, or repeated -c flags (required)
  -d, --dateid   Target date as YYYYMMDD or YYYY-MM-DD, e.g. 20261214 (required)
  -i, --image    Optional background image URL
  -s, --side     Optional label alignment on iOS Kr card: left or right (default: right)
      --color    Optional Home page hex background color, e.g. #EEE6D4
  -h, --help     Show this help message

Examples:
  pnpm create:krpre -m 夕 -t 静夜思 -a 李白 -c "床前明月光，疑是地上霜，举头望明月，低头思故乡" -d 20261214
  pnpm create:krpre --mode 朝 --title 春晓 --author 孟浩然 -c 春眠不觉晓 -c 处处闻啼鸟 -d 2026-12-15`

export type ParseCreateKrPreResult =
  | { help: true }
  | { help: false; params: HomeKrPreParams }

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

export function parseCreateKrPreArgs(argv: string[]): ParseCreateKrPreResult {
  const normalizedArgv = argv[0] === '--' ? argv.slice(1) : argv

  const { values } = parseArgs({
    args: normalizedArgv,
    options: {
      mode: { type: 'string', short: 'm' },
      title: { type: 'string', short: 't' },
      author: { type: 'string', short: 'a' },
      content: { type: 'string', short: 'c', multiple: true },
      dateid: { type: 'string', short: 'd' },
      image: { type: 'string', short: 'i' },
      side: { type: 'string', short: 's' },
      color: { type: 'string' },
      help: { type: 'boolean', short: 'h' },
    },
    allowPositionals: false,
    strict: true,
  })

  if (values.help) {
    return { help: true }
  }

  const mode = values.mode?.trim() ?? ''
  if (!VALID_MODES.has(mode)) {
    throw new Error('Missing or invalid --mode. Expected "朝" or "夕".')
  }

  const title = values.title?.trim() ?? ''
  if (!title) {
    throw new Error('Missing required --title.')
  }

  const author = values.author?.trim() ?? ''
  if (!author) {
    throw new Error('Missing required --author.')
  }

  const content = parseContent(values.content ?? [])
  if (content.length === 0) {
    throw new Error('Missing required --content.')
  }

  if (!values.dateid?.trim()) {
    throw new Error('Missing required --dateid (YYYYMMDD or YYYY-MM-DD).')
  }
  const dateid = parseDateId(values.dateid)

  const image = values.image?.trim() || undefined
  let side: KrSide | undefined
  if (values.side !== undefined) {
    const normalizedSide = values.side.trim().toLowerCase()
    if (!VALID_SIDES.has(normalizedSide)) {
      throw new Error(`Invalid --side "${values.side}". Expected "left" or "right".`)
    }
    side = normalizedSide as KrSide
  }

  let color: string | undefined
  if (values.color !== undefined) {
    const normalizedColor = normalizeHexColor(values.color)
    if (normalizedColor === null) {
      throw new Error(`Invalid --color "${values.color}". Expected a 6-digit hex color like #EEE6D4.`)
    }
    color = normalizedColor
  }

  return {
    help: false,
    params: {
      mode,
      title,
      author,
      content,
      dateid,
      ...(image ? { image } : {}),
      ...(side ? { side } : {}),
      ...(color ? { color } : {}),
    },
  }
}

async function main(): Promise<void> {
  const parsed = parseCreateKrPreArgs(process.argv.slice(2))
  if (parsed.help) {
    console.info(USAGE)
    return
  }

  await connectDB()
  try {
    const created = await HomeService.createKrPre(parsed.params)
    console.info('[create:krpre] created HomeKrPre:', JSON.stringify(created.toObject(), null, 2))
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
      console.error(`[create:krpre] failed: ${message}\n\n${USAGE}`)
      process.exit(1)
    })
}
