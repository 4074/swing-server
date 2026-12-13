 
/**
 * Poetry "lite" dataset helpers (port of
 * `src/tools/database/insertPoetryLite.js`).
 *
 * The original file was a scratch script: it declared several data
 * transformation functions and the calls at the top
 * (`connect`, `fixEmptyTitle`, `makePoetry`, `insertPoetry`, `makeSongCi`,
 * `makeTangPoetry`) were all commented out, so running it did nothing. This
 * port exposes the same operations as CLI tasks instead of editing the file
 * each time. The functions/transformations themselves are kept 1:1.
 *
 * Usage:
 *   pnpm db:insert-poetry-lite                       # same as "insert-poetry"
 *   pnpm db:insert-poetry-lite -- <task>             # e.g. make-song-ci
 *
 * Tasks (DB tasks read/write MongoDB, dataset tasks only write JSON files):
 *   insert-poetry     read DATA_DIR/lite/*.json, write DATA_DIR/lite/insert.json
 *                     and mongoimport the missing poems into `poetrys_lite`
 *                     (needs the `poetrys` collection to dedupe against)
 *   fix-empty-title   repair poetrys with an empty title (author/title encoded
 *                     in the first paragraph as "author?title?part")
 *   make-poetry       fill `authors.poetry` with the first sentence of their
 *                     first imported poem
 *   make-letter       fill/uppercase `authors.letter` using pinyin
 *   insert-author     dry run: prepare the author_lite records from
 *                     RESOURCE_DIR/poetry/json/authors.{tang,song}.json and
 *                     RESOURCE_DIR/poetry/ci/author.song.json (the original
 *                     insert step was commented out)
 *   make-song-ci      RESOURCE_DIR/poetry/ci/ci.song*.json
 *                     -> DATA_DIR/lite/song_ci.json
 *   make-tang-poetry  RESOURCE_DIR/poetry/lite/qts.json
 *                     -> DATA_DIR/lite/tang_poetry.json
 *
 * Datasets are NOT vendored; every task reports the exact expected path when
 * its input is missing. `RESOURCE_DIR` / `DATA_DIR` override the defaults.
 */
import '@swing/core/env'
import { execFile } from 'node:child_process'
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { promisify } from 'node:util'
import { pinyin } from 'pinyin'
import { config } from '@swing/core/config'
import { connectDB, disconnectDB } from '@swing/core/db'
import { Author, Poetry } from '@swing/core/models'
import { fileExists } from '@swing/core/utils/fs'
import t2s from '@swing/core/utils/t2s'

const execFileAsync = promisify(execFile)

function liteDir(): string {
  return path.join(config.paths.dataDir, 'lite')
}

async function readJsonArray(filePath: string): Promise<any[]> {
  if (!fileExists(filePath)) {
    throw new Error(
      `缺少数据集 (missing dataset): ${filePath}\n` +
        '请把数据集放到 RESOURCE_DIR / DATA_DIR，或通过环境变量指定目录。\n' +
        'Place the dataset under RESOURCE_DIR / DATA_DIR or set those environment variables.'
    )
  }
  const content = await readFile(filePath, 'utf8')
  let parsed: unknown
  try {
    parsed = JSON.parse(content)
  } catch {
    throw new Error(`JSON 解析失败 (invalid JSON): ${filePath}`)
  }
  if (!Array.isArray(parsed)) {
    throw new Error(`数据集必须是 JSON 数组 (expected a JSON array): ${filePath}`)
  }
  return parsed
}

async function writeJson(filePath: string, data: unknown): Promise<void> {
  await mkdir(path.dirname(filePath), { recursive: true })
  await writeFile(filePath, JSON.stringify(data, null, 2), 'utf8')
  console.info(`[insert-poetry-lite] wrote ${filePath}`)
}

/** Faithful port of the original release/part file-name ordering. */
function sortNames(names: string[]): string[] {
  return names.sort((a, b) => {
    const an = a.split('.')
    const bn = b.split('.')
    if (an[1] !== bn[1]) {
      return an[1] > bn[1] ? -1 : 1
    }
    return parseInt(an[2]) <= parseInt(bn[2]) ? -1 : 1
  })
}

function makeKey(s: any): string {
  return String(s.title) + '---' + String(s.author)
}

async function mongoimport(file: string, collection: string, drop: boolean): Promise<void> {
  const args = ['--uri', config.database.uri, '--collection', collection, '--jsonArray']
  if (drop) args.push('--drop')
  args.push('--file', file)

  console.info(`[insert-poetry-lite] mongoimport --collection ${collection} --file ${file}`)
  try {
    const { stdout, stderr } = await execFileAsync('mongoimport', args)
    if (stdout.trim()) console.info(stdout.trim())
    if (stderr.trim()) console.info(stderr.trim())
  } catch (error) {
    const err = error as NodeJS.ErrnoException & { stderr?: string }
    if (err.code === 'ENOENT') {
      throw new Error(
        '未找到 mongoimport 命令 (mongoimport not found). 请安装 MongoDB Database Tools 并确保它在 PATH 中。\n' +
          'Install MongoDB Database Tools and make sure `mongoimport` is on your PATH.',
        { cause: error }
      )
    }
    const detail = (err.stderr || err.message || '').trim()
    throw new Error(`mongoimport 导入失败 (mongoimport failed): ${detail}`, { cause: error })
  }
}

/* -------------------------------------------------------------------------- */
/*                                  DB tasks                                  */
/* -------------------------------------------------------------------------- */

async function fixEmptyTitle(): Promise<void> {
  const poetrys = await Poetry.find({ title: '' })
  let i = 0
  for (const item of poetrys) {
    if (item.paragraphs.length) {
      const ps = item.paragraphs[0].split('?')
      if (ps.length === 3) {
        item.author = ps[0]
        item.title = ps[1] + '·' + ps[2]
        item.paragraphs = item.paragraphs.slice(1)
        console.info(ps)
        i++
        await item.save()
      }
    }
  }
  console.info(`[insert-poetry-lite] fix-empty-title: ${i} documents updated`)
}

async function makePoetry(): Promise<void> {
  const authors = await Author.find()

  const poetrys = await Poetry.find()
  const poetrysByAuthor: Record<string, any[]> = {}
  for (const p of poetrys) {
    if (!poetrysByAuthor[p.author]) {
      poetrysByAuthor[p.author] = []
    }
    poetrysByAuthor[p.author].push(p)
  }

  let i = 0
  for (const item of authors) {
    if (!item.poetry) {
      const name = item.name
      let first: string | undefined

      const list = poetrysByAuthor[name]
      if (list) {
        let poetry = list[0]
        if (poetry && poetry.paragraphs.length === 0) {
          poetry = list[1]
        }
        if (poetry && poetry.paragraphs.length > 0) {
          first = poetry.paragraphs[0].replace(/[，。？！]$/, '')
        }
      }

      // The original stored `undefined` for authors without any imported poem
      // (Mongoose unsets the path); the cast keeps that behaviour.
      item.poetry = first as string
      await item.save()
      i++
    }
  }
  console.info(`[insert-poetry-lite] make-poetry: ${i} authors updated`)
}

async function makeLetter(): Promise<void> {
  const authors = await Author.find()
  let i = 0
  for (const item of authors) {
    if (!item.letter) {
      const char = item.name ? item.name.charAt(0) : ''
      if (!char) continue
      const letter = pinyin(char, { style: pinyin.STYLE_FIRST_LETTER })[0][0]
      item.letter = letter
      await item.save()
      i++
    } else {
      item.letter = item.letter.toUpperCase()
      await item.save()
    }
  }
  console.info(`[insert-poetry-lite] make-letter: ${i} authors updated`)
}

async function insertAuthor(): Promise<void> {
  const data: any[] = []
  const authors = await Author.find()
  const authorsByName: Record<string, any> = {}
  for (const item of authors) {
    authorsByName[item.name] = item
  }

  const poetrys = await Poetry.find()
  const poetrysByAuthor: Record<string, any[]> = {}
  for (const p of poetrys) {
    if (!poetrysByAuthor[p.author]) {
      poetrysByAuthor[p.author] = []
    }
    poetrysByAuthor[p.author].push(p)
  }

  const jsonDir = path.join(config.paths.resourceDir, 'poetry', 'json')
  const ciDir = path.join(config.paths.resourceDir, 'poetry', 'ci')
  const sources = [
    { filename: path.join(jsonDir, 'authors.tang.json'), dynasty: '唐', shortDescription: false },
    { filename: path.join(jsonDir, 'authors.song.json'), dynasty: '宋', shortDescription: false },
    { filename: path.join(ciDir, 'author.song.json'), dynasty: '宋', shortDescription: true },
  ]

  const missing = sources.filter((source) => !fileExists(source.filename)).map((source) => source.filename)
  if (missing.length > 0) {
    throw new Error(
      `缺少作者数据集 (missing author dataset files):\n  ${missing.join('\n  ')}\n` +
        '请把数据集放到 RESOURCE_DIR/poetry/json 与 RESOURCE_DIR/poetry/ci，或通过 RESOURCE_DIR 指定目录。\n' +
        'Place them under RESOURCE_DIR/poetry/json and RESOURCE_DIR/poetry/ci or set RESOURCE_DIR.'
    )
  }

  for (const source of sources) {
    console.info(source.filename)
    const as = await readJsonArray(source.filename)
    for (const a of as) {
      const name = t2s(String(a.name ?? ''))
      const desc = source.shortDescription ? a['short_description'] : t2s(String(a.desc ?? ''))

      let first: string | undefined
      let count = 0

      const list = poetrysByAuthor[name]
      if (list) {
        let poetry = list[0]
        if (poetry && poetry.paragraphs.length === 0) {
          poetry = list[1]
        }
        if (poetry && poetry.paragraphs.length > 0) {
          first = poetry.paragraphs[0].replace(/[，。？！]$/, '')
        }
        count = list.length
      }

      if (!authorsByName[name]) {
        authorsByName[name] = true
        data.push({
          name,
          desc,
          dynasty: source.dynasty,
          poetry: first,
          count,
          from: 'lite',
        })
      } else if (typeof authorsByName[name] !== 'boolean') {
        if (authorsByName[name].count < count) {
          console.info(name, 'update count', authorsByName[name].count, count)
          authorsByName[name].count = count
          await authorsByName[name].save()
        }
      }
    }
  }

  console.info(`[insert-poetry-lite] insert-author: ${data.length} new author records prepared`)
  console.info(
    '[insert-poetry-lite] insert-author is a dry run: the original script has its insert/mongoimport step commented out'
  )

  // The original built the same `data` array and then had the JSON write +
  // mongoimport commented out; keep the dry run instead of inventing an import.
}

async function insertPoetry(): Promise<void> {
  const dir = liteDir()
  if (!fileExists(dir)) {
    throw new Error(
      `缺少 lite 数据集目录 (missing lite dataset directory): ${dir}\n` +
        '先运行 make-song-ci / make-tang-poetry 生成数据集，或把文件放到 DATA_DIR/lite。\n' +
        'Run make-song-ci / make-tang-poetry first, or place the files under DATA_DIR/lite.'
    )
  }

  const data: any[] = []
  const poetrys = await Poetry.find()
  const poetrysByKey: Record<string, boolean> = {}

  for (const item of poetrys) {
    poetrysByKey[makeKey(item)] = true
  }

  const names = (await readdir(dir)).filter((name) => name.endsWith('.json') && name !== 'insert.json')
  if (names.length === 0) {
    throw new Error(
      `DATA_DIR/lite 中没有可导入的数据集 (no *.json dataset in ${dir}); ` +
        '运行 make-song-ci / make-tang-poetry 或放入数据文件。'
    )
  }

  for (const name of names) {
    console.info(name)
    const file = await readJsonArray(path.join(dir, name))
    for (const p of file) {
      if (!poetrysByKey[makeKey(p)]) {
        data.push(p)
      }
    }
  }

  console.info(`[insert-poetry-lite] ${data.length} poems to insert`)

  const file = path.join(dir, 'insert.json')
  await writeJson(file, data)

  await mongoimport(file, 'poetrys_lite', false)
}

/* -------------------------------------------------------------------------- */
/*                              Dataset tasks                                 */
/* -------------------------------------------------------------------------- */

async function makeSongCi(): Promise<void> {
  let data: any[] = []
  const dir = path.join(config.paths.resourceDir, 'poetry', 'ci')

  if (!fileExists(dir)) {
    throw new Error(
      `缺少宋词数据集目录 (missing song-ci dataset directory): ${dir}\n` +
        '请把数据集放到 RESOURCE_DIR/poetry/ci，或通过 RESOURCE_DIR 指定目录。\n' +
        'Place the datasets under RESOURCE_DIR/poetry/ci or set RESOURCE_DIR.'
    )
  }

  const names = sortNames((await readdir(dir)).filter((name) => /ci\.song/.test(name)))
  if (names.length === 0) {
    throw new Error(`没有找到宋词数据集 (no ci.song*.json file) in ${dir}`)
  }

  for (const name of names) {
    console.info(name)
    const file = await readJsonArray(path.join(dir, name))
    data = data.concat(file)
  }

  const list: any[] = []
  for (const item of data) {
    const author = item.author
    const paragraphs: string[] = Array.isArray(item.paragraphs) ? item.paragraphs : []
    const first = paragraphs.length > 0 ? paragraphs[0].split(/[，。？！]/)[0] : ''
    const rhythmic = String(item.rhythmic ?? '').split('・')[0]

    if (!first) continue

    const title = rhythmic + '·' + first
    list.push({
      author,
      title,
      paragraphs: item.paragraphs,
      rhythmic,
      dynasty: '宋',
      genre: '词',
      from: 'lite',
    })
  }

  await writeJson(path.join(liteDir(), 'song_ci.json'), list)
}

async function makeTangPoetry(): Promise<void> {
  const file = path.join(config.paths.resourceDir, 'poetry', 'lite', 'qts.json')
  const data = await readJsonArray(file)

  const list: any[] = []
  for (const item of data) {
    const author = item[2]
    const title = item[3]
    const paragraphs: string[] = []
    const content = String(item[4] ?? '')
    const ps = content.split('\n').filter((i) => !!i)

    for (const p of ps) {
      const matcher = p.match(/。/g)
      if (matcher) {
        if (matcher.length > 1) {
          const pa = p.split('。')
          for (const pi of pa) {
            if (pi) {
              paragraphs.push(pi + '。')
            }
          }
        } else {
          paragraphs.push(p)
        }
      } else {
        paragraphs.push(p)
      }
    }

    list.push({
      author,
      title,
      paragraphs,
      dynasty: '唐',
      genre: '诗',
      from: 'lite',
    })
  }

  await writeJson(path.join(liteDir(), 'tang_poetry.json'), list)
}

/* -------------------------------------------------------------------------- */
/*                                   Entry                                    */
/* -------------------------------------------------------------------------- */

interface TaskDefinition {
  description: string
  requiresDB: boolean
  run: () => Promise<void>
}

const tasks: Record<string, TaskDefinition> = {
  'insert-poetry': {
    description: 'read DATA_DIR/lite/*.json and mongoimport the missing poems into poetrys_lite',
    requiresDB: true,
    run: insertPoetry,
  },
  'fix-empty-title': {
    description: 'repair poetrys documents whose title is empty',
    requiresDB: true,
    run: fixEmptyTitle,
  },
  'make-poetry': {
    description: 'fill authors.poetry from their first imported poem',
    requiresDB: true,
    run: makePoetry,
  },
  'make-letter': {
    description: 'fill / uppercase authors.letter using pinyin',
    requiresDB: true,
    run: makeLetter,
  },
  'insert-author': {
    description: 'dry run: prepare author records from the resource datasets',
    requiresDB: true,
    run: insertAuthor,
  },
  'make-song-ci': {
    description: 'RESOURCE_DIR/poetry/ci/ci.song*.json -> DATA_DIR/lite/song_ci.json',
    requiresDB: false,
    run: makeSongCi,
  },
  'make-tang-poetry': {
    description: 'RESOURCE_DIR/poetry/lite/qts.json -> DATA_DIR/lite/tang_poetry.json',
    requiresDB: false,
    run: makeTangPoetry,
  },
}

function printUsage(): void {
  console.info('用法 (usage): pnpm db:insert-poetry-lite -- <task>')
  console.info('  <task> 省略时默认为 insert-poetry\n')
  console.info('可用任务 (available tasks):')
  for (const name of Object.keys(tasks)) {
    const task = tasks[name]
    console.info(`  ${name.padEnd(18)} ${task.requiresDB ? '[DB] ' : '[   ]'} ${task.description}`)
  }
}

async function main(): Promise<void> {
  const taskName = process.argv[2] ?? 'insert-poetry'

  if (taskName === '-h' || taskName === '--help' || taskName === 'help') {
    printUsage()
    return
  }

  const task = tasks[taskName]
  if (!task) {
    printUsage()
    throw new Error(`未知任务 (unknown task): ${taskName}`)
  }

  console.info(`[insert-poetry-lite] running task: ${taskName}`)
  if (!task.requiresDB) {
    await task.run()
    return
  }

  await connectDB()
  try {
    await task.run()
  } finally {
    await disconnectDB().catch(() => undefined)
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    const message = error instanceof Error ? error.message : String(error)
    console.error(`[db:insert-poetry-lite] failed: ${message}`)
    process.exit(1)
  })
