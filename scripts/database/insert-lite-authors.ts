 
/**
 * Build the `author_lite` collection from the `authors` + `poetrys` collections
 * (port of `src/tools/database/insertLiteAuthor.js`).
 *
 * For every author the script counts its poems, keeps the 2000 most prolific
 * authors and re-inserts them with `poetry: <count>`. No dataset files are
 * needed: run `pnpm db:insert-authors` and `pnpm db:insert-poetry` first.
 *
 * Fixes vs. the original:
 *  - the original iterated `AuthorService.list()` (a flat author array) as if
 *    it returned groups (`group.data`), which crashed; the flat list is now
 *    iterated directly and the author count is logged instead;
 *  - `AuthorService.list({})` is called with the original argument intent
 *    (`refresh = 0` just meant "read from cache if present"), the rewritten
 *    service has `refresh = false` as default.
 */
import '@swing/core/env'
import { connectDB, disconnectDB } from '@swing/core/db'
import { AuthorLite } from '@swing/core/models'
import { AuthorService, PoetryService } from '@swing/core/services'

const MAX_AUTHORS = 2000

async function insert(author: Record<string, any>, poetry: any[]): Promise<void> {
  for (const p of poetry) {
    const existing = author[p.author]
    if (existing) {
      author[p.author] = {
        ...existing,
        poetry: Number(existing.poetry ?? 0) + 1,
      }
    }
  }

  let authorForInsert = Object.values(author)
  console.info(`[db:insert-lite-authors] ${authorForInsert.length} authors loaded`)
  authorForInsert.sort((a, b) => (a.poetry >= b.poetry ? -1 : 1))
  authorForInsert = authorForInsert.slice(0, MAX_AUTHORS)
  console.info(`[db:insert-lite-authors] top author: ${authorForInsert[0]?.name ?? '(none)'}`)

  if (authorForInsert.length === 0) {
    throw new Error('没有可插入的作者 (no authors to insert), 请先导入 authors / poetrys 集合')
  }

  await AuthorLite.insertMany(authorForInsert)
  console.info(`[db:insert-lite-authors] inserted ${authorForInsert.length} author_lite documents`)
}

async function main(): Promise<void> {
  await connectDB()
  try {
    await AuthorLite.deleteMany({})

    const authors = await AuthorService.list({})
    const authorByKey: Record<string, any> = {}
    let total = 0
    for (const author of authors) {
      // Hydrated documents -> plain object. A Redis cache hit returns plain
      // objects already, so both shapes are accepted.
      const raw = typeof author.toObject === 'function' ? author.toObject() : { ...author }
      authorByKey[raw.name] = { ...raw, poetry: 0 }
      total++
    }
    console.info(`[db:insert-lite-authors] ${total} authors`)

    if (total === 0) {
      throw new Error('authors 集合为空 (the authors collection is empty), 请先运行 pnpm db:insert-authors')
    }

    const poetry = await PoetryService.list()
    console.info(`[db:insert-lite-authors] ${poetry.length} poetry records`)

    await insert(authorByKey, poetry)
  } finally {
    await disconnectDB().catch(() => undefined)
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    const message = error instanceof Error ? error.message : String(error)
    console.error(`[db:insert-lite-authors] failed: ${message}`)
    process.exit(1)
  })
