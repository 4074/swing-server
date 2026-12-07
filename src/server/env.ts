import fs from 'node:fs'
import path from 'node:path'

/**
 * Load environment variables for standalone scripts.
 *
 * Next.js loads `.env*` files itself for the app runtime. Scripts executed
 * through `tsx` (crawlers, database importers, scheduler, socket server) do
 * not go through that pipeline, so they call this helper first.
 *
 * Node.js >= 20.12 ships `process.loadEnvFile`, which never overrides values
 * that are already present in `process.env`.
 */
export function loadEnv(): void {
  if (typeof process.loadEnvFile !== 'function') return

  const files = ['.env.local', '.env']
  for (const file of files) {
    // `turbopackIgnore` keeps Next.js from tracing the whole project because of
    // this runtime-only, script-facing env loader.
    const fullPath = path.join(process.cwd(), /* turbopackIgnore: true */ file)
    if (!fs.existsSync(fullPath)) continue
    try {
      process.loadEnvFile(fullPath)
    } catch {
      // Ignore malformed env files; explicit `env` variables still work.
    }
  }
}
