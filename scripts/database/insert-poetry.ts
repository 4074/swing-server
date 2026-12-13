 
/**
 * Build the poetry import file and load it with `mongoimport`
 * (port of `src/tools/database/insertPoetry.js`).
 *
 * Expected datasets (NOT vendored in this repository), read from
 * `config.paths.resourceDir` (default `./resource`, override with
 * `RESOURCE_DIR`):
 *
 *   resource/poetry/json/poetry*.json    (any file matching /poet/)
 *
 * Output: `DATA_DIR/github/poetry.json` (default `./data/github/poetry.json`),
 * then imported into the `poetry_github` collection.
 *
 * The original hardcoded `mongoimport -d yard ...`; this port passes the
 * configured `MONGODB_URI` through `--uri` so credentials/database from the
 * environment are honoured. `mongoimport` (MongoDB Database Tools) must be
 * installed; a missing binary produces a clear error instead of a stack trace.
 */
import '@swing/core/env'
import { execFile } from 'node:child_process'
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { promisify } from 'node:util'
import { config } from '@swing/core/config'
import { fileExists } from '@swing/core/utils/fs'
import t2s from '@swing/core/utils/t2s'

const execFileAsync = promisify(execFile)
const COLLECTION = 'poetry_github'

async function readJsonArray(filePath: string): Promise<any[]> {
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

/** Faithful port of the original file-name ordering (release, then part number). */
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

async function getDataFromJSON(): Promise<any[]> {
  let data: any[] = []
  const dir = path.join(config.paths.resourceDir, 'poetry', 'json')

  if (!fileExists(dir)) {
    throw new Error(
      `缺少数据集目录 (missing dataset directory): ${dir}\n` +
        '请把 poetry 数据集放到 RESOURCE_DIR/poetry/json，或通过 RESOURCE_DIR 指定目录。\n' +
        'Place the poetry JSON datasets under RESOURCE_DIR/poetry/json or set RESOURCE_DIR.'
    )
  }

  const names = sortNames((await readdir(dir)).filter((name) => /poet/.test(name)))
  if (names.length === 0) {
    throw new Error(
      `没有找到诗词数据集 (no *poet*.json file found) in ${dir}\n` + 'Expected e.g. poetry.tang.json / poetry.song.json.'
    )
  }

  for (const name of names) {
    console.info(`[db:insert-poetry] ${name}`)
    const file = await readJsonArray(path.join(dir, name))
    data = data.concat(file)
  }

  for (const item of data) {
    item.title_s = t2s(item.title ?? '')
    item.author_s = t2s(item.author ?? '')
    const paragraphs = Array.isArray(item.paragraphs) ? item.paragraphs : []
    item.paragraphs_s = paragraphs.map((p: string) => t2s(p))
  }

  return data
}

async function insert(file: string, collection: string): Promise<void> {
  const args = [
    '--uri',
    config.database.uri,
    '--collection',
    collection,
    '--jsonArray',
    '--drop',
    '--file',
    file,
  ]
  console.info(`[db:insert-poetry] mongoimport --collection ${collection} --file ${file}`)

  try {
    const { stdout, stderr } = await execFileAsync('mongoimport', args)
    if (stdout.trim()) console.info(stdout.trim())
    if (stderr.trim()) console.info(stderr.trim())
  } catch (error) {
    const err = error as NodeJS.ErrnoException & { stderr?: string; stdout?: string }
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

async function main(): Promise<void> {
  const data = await getDataFromJSON()
  if (data.length === 0) {
    throw new Error('诗词数据集为空 (the poetry dataset is empty), nothing to import')
  }
  console.info(`[db:insert-poetry] ${data.length} poetry documents`)

  const output = path.join(config.paths.dataDir, 'github', 'poetry.json')
  await mkdir(path.dirname(output), { recursive: true })
  await writeFile(output, JSON.stringify(data, null, 2), 'utf8')
  console.info(`[db:insert-poetry] wrote ${output}`)

  await insert(output, COLLECTION)
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    const message = error instanceof Error ? error.message : String(error)
    console.error(`[db:insert-poetry] failed: ${message}`)
    process.exit(1)
  })
