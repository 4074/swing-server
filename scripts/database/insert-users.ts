/**
 * Insert the demo users used by the fake like/comment jobs (`pnpm db:insert-users`).
 *
 * NOTE (deviation): the original `src/tools/database/insertUser.js` was an
 * empty 0-byte file even though the old package.json already wired an
 * `insertUser` npm script. The only user-seeding logic in the original project
 * is `FakeService.insertUser` (also exposed as `POST /api/fake/insertUser`),
 * so this port runs that ported service instead of doing nothing.
 *
 * The service is idempotent: it skips users that already exist (id 100) and
 * inserts the demo accounts below ids 100+ when they are missing.
 */
import '@swing/core/env'
import { connectDB, disconnectDB } from '@swing/core/db'
import { FakeService } from '@swing/core/services'

async function main(): Promise<void> {
  await connectDB()
  try {
    const message = await FakeService.insertUser()
    console.info(`[db:insert-users] ${String(message)}`)
  } finally {
    await disconnectDB().catch(() => undefined)
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    const message = error instanceof Error ? error.message : String(error)
    console.error(`[db:insert-users] failed: ${message}`)
    process.exit(1)
  })
