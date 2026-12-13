 
/**
 * Import author records from the poetry dataset (port of
 * `src/tools/database/insertAuthor.js`).
 *
 * Expected datasets (NOT vendored in this repository), read from
 * `config.paths.resourceDir` (default `./resource`, override with `RESOURCE_DIR`):
 *
 *   resource/poetry/json/authors.tang.json
 *   resource/poetry/json/authors.song.json
 *   (any file in that directory whose name contains "authors")
 *
 * For every record the script:
 *  - sets dynasty to 宋 for *song* files, otherwise 唐;
 *  - looks up the first imported poetry of the author and stores its first
 *    paragraph as `sentence`;
 *  - stores the simplified name (`t2s`) as `name_simple` and its pinyin first
 *    letter as `letter`.
 *
 * The original replaced the collection with the callback API `Author.remove()`
 * and inserted staggered 10000-document chunks through `setTimeout`; this port
 * awaits `deleteMany` + sequential `insertMany` batches (same chunk size).
 */
import '@swing/core/env'
import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { pinyin } from 'pinyin'
import { config } from '@swing/core/config'
import { connectDB, disconnectDB } from '@swing/core/db'
import { Author, Poetry } from '@swing/core/models'
import { fileExists } from '@swing/core/utils/fs'
import t2s from '@swing/core/utils/t2s'

const CHUNK_SIZE = 10000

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

async function getDataFromJSON(poetrys: any[]): Promise<any[]> {
  const data: any[] = []
  const date = new Date()
  const dir = path.join(config.paths.resourceDir, 'poetry', 'json')

  if (!fileExists(dir)) {
    throw new Error(
      `缺少数据集目录 (missing dataset directory): ${dir}\n` +
        '请把 poetry 数据集放到 RESOURCE_DIR/poetry/json，或通过 RESOURCE_DIR 指定目录。\n' +
        'Place the poetry JSON datasets under RESOURCE_DIR/poetry/json or set RESOURCE_DIR.'
    )
  }

  const names = (await readdir(dir)).filter((name) => /authors/.test(name)).sort()
  if (names.length === 0) {
    throw new Error(
      `没有找到作者数据集 (no *authors*.json file found) in ${dir}\n` +
        'Expected e.g. authors.tang.json / authors.song.json.'
    )
  }

  for (const name of names) {
    const file = await readJsonArray(path.join(dir, name))
    for (const item of file) {
      data.push({
        ...item,
        dynasty: name.indexOf('song') >= 0 ? '宋' : '唐',
      })
    }
    console.info(`[db:insert-authors] ${name}: ${file.length} records (total ${data.length})`)
  }

  let i = 0
  for (const item of data) {
    item.create_at = date
    item.update_at = date

    const poetry = poetrys.find((p) => p.author === item.name)
    item.sentence =
      poetry && Array.isArray(poetry.paragraphs) && poetry.paragraphs.length > 0
        ? poetry.paragraphs[0]
        : ''

    const nameSimple = t2s(String(item.name ?? ''))
    item.name_simple = nameSimple
    item.letter =
      nameSimple.length > 0 ? pinyin(nameSimple.charAt(0), { style: pinyin.STYLE_FIRST_LETTER })[0][0] : ''
    i++
  }
  console.info(`[db:insert-authors] transformed ${i} author records`)

  return data
}

async function main(): Promise<void> {
  await connectDB()
  try {
    const poetrys = await Poetry.find({})
    console.info(`[db:insert-authors] loaded ${poetrys.length} poetry documents`)

    const data = await getDataFromJSON(poetrys)
    if (data.length === 0) {
      throw new Error('作者数据集为空 (the author dataset is empty), nothing to insert')
    }

    await Author.deleteMany({})
    for (let index = 0; index < data.length; index += CHUNK_SIZE) {
      const chunk = data.slice(index, index + CHUNK_SIZE)
      await Author.insertMany(chunk)
      console.info(`[db:insert-authors] inserted ${Math.min(index + CHUNK_SIZE, data.length)}/${data.length}`)
    }
  } finally {
    await disconnectDB().catch(() => undefined)
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    const message = error instanceof Error ? error.message : String(error)
    console.error(`[db:insert-authors] failed: ${message}`)
    process.exit(1)
  })
