/**
 * Import the gushiwen JSON dumps with `mongoimport`
 * (port of `src/tools/database/insertGushiwen.js`).
 *
 * Expected datasets (NOT vendored in this repository), read from
 * `config.paths.dataDir` (default `./data`, override with `DATA_DIR`):
 *
 *   data/gushiwen/authors.json
 *   data/gushiwen/collections.json
 *   data/gushiwen/poetrys.json
 *
 * Each file is imported into the collection of the same name
 * (`--drop --jsonArray`, like the original). This script does not talk to
 * Mongoose at all; `mongoimport` connects with the configured `MONGODB_URI`
 * (the original hardcoded `-d yard`).
 *
 * The original executed the three `mongoimport` calls in parallel callbacks and
 * exported `insert(name)`; this port keeps the default export and awaits the
 * imports sequentially, validating that all three files exist first.
 */
import '@swing/core/env'
import { execFile } from 'node:child_process'
import path from 'node:path'
import { promisify } from 'node:util'
import { config } from '@swing/core/config'
import { fileExists } from '@swing/core/utils/fs'

const execFileAsync = promisify(execFile)

const names = ['authors', 'collections', 'poetrys'] as const

/** Import one `<name>.json` dump into the collection of the same name. */
export default async function insert(name: string): Promise<void> {
  const file = path.join(config.paths.dataDir, 'gushiwen', `${name}.json`)
  const args = [
    '--uri',
    config.database.uri,
    '--collection',
    name,
    '--jsonArray',
    '--drop',
    '--file',
    file,
  ]
  console.info(`[db:insert-gushiwen] mongoimport --collection ${name} --file ${file}`)

  try {
    const { stdout, stderr } = await execFileAsync('mongoimport', args)
    console.info(`[db:insert-gushiwen] imported ${name}`)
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
    throw new Error(`mongoimport 导入 ${name} 失败 (mongoimport failed): ${detail}`, {
      cause: error,
    })
  }
}

async function main(): Promise<void> {
  const dir = path.join(config.paths.dataDir, 'gushiwen')
  const missing = names.filter((name) => !fileExists(path.join(dir, `${name}.json`)))

  if (missing.length > 0) {
    throw new Error(
      `缺少 gushiwen 数据集 (missing gushiwen dataset files) in ${dir}: ` +
        missing.map((name) => `${name}.json`).join(', ') +
        '\n请把数据集放到 DATA_DIR/gushiwen 或通过 DATA_DIR 指定目录。\n' +
        'Place the JSON dumps under DATA_DIR/gushiwen or set DATA_DIR.'
    )
  }

  for (const name of names) {
    await insert(name)
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    const message = error instanceof Error ? error.message : String(error)
    console.error(`[db:insert-gushiwen] failed: ${message}`)
    process.exit(1)
  })
