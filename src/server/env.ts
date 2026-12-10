/**
 * Load `.env.local` and `.env` into `process.env` at startup.
 *
 * Imported first by `server.ts` and standalone scripts (`tsx scripts/...`).
 * Node.js >= 20.12 ships `process.loadEnvFile`, which never overrides values
 * that are already present in `process.env`.
 */
export function loadEnv(): void {
  if (typeof process.loadEnvFile !== 'function') return

  // Relative paths are resolved against process.cwd(); missing files throw,
  // which is expected and ignored.
  for (const file of ['.env.local', '.env']) {
    try {
      process.loadEnvFile(file)
    } catch {
      // Ignore missing/malformed env files; explicit env vars still work.
    }
  }
}

loadEnv()
