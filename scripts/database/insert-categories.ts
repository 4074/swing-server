/**
 * Seed the `category` collection (port of `src/tools/database/insertCategory.js`).
 *
 * The original imported `resource/category.js` and dropped/re-inserted the
 * collection with the callback based `Category.remove()` / `insertMany()`.
 * The rewrite uses the already ported seed array from
 * `src/server/data/category.ts` and awaits both operations.
 */
import '@swing/core/env'
import { categorySeed } from '@swing/core/data/category'
import { connectDB, disconnectDB } from '@swing/core/db'
import { Category } from '@swing/core/models'

async function main(): Promise<void> {
  await connectDB()
  try {
    await Category.deleteMany({})
    await Category.insertMany(categorySeed)
    console.info(`[db:insert-categories] inserted ${categorySeed.length} categories`)
  } finally {
    await disconnectDB().catch(() => undefined)
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    const message = error instanceof Error ? error.message : String(error)
    console.error(`[db:insert-categories] failed: ${message}`)
    process.exit(1)
  })
