import fs from 'node:fs'
import path from 'node:path'

let cachedWorkspaceRoot: string | null = null

/**
 * Walk upward from `startDir` (default `process.cwd()`) to locate the monorepo
 * root containing `pnpm-workspace.yaml`. Falls back to `startDir`.
 */
export function getWorkspaceRoot(startDir: string = process.cwd()): string {
  if (startDir === process.cwd() && cachedWorkspaceRoot) {
    return cachedWorkspaceRoot
  }

  let current = path.resolve(startDir)
  while (true) {
    if (fs.existsSync(path.join(current, 'pnpm-workspace.yaml'))) {
      if (startDir === process.cwd()) {
        cachedWorkspaceRoot = current
      }
      return current
    }
    const parent = path.dirname(current)
    if (parent === current) {
      break
    }
    current = parent
  }

  return path.resolve(startDir)
}

/**
 * Load `.env.local` and `.env` into `process.env` at startup.
 *
 * Checks the current working directory first (for app-specific overrides), then
 * the monorepo root (for shared credentials like MONGODB_URI / COS / ADMIN_SESSION_SECRET).
 * Node.js >= 20.12's `process.loadEnvFile` never overrides values already set in `process.env`.
 */
export function loadEnv(): void {
  if (typeof process.loadEnvFile !== 'function') return

  const cwd = process.cwd()
  const root = getWorkspaceRoot(cwd)
  const dirs = cwd === root ? [cwd] : [cwd, root]

  for (const dir of dirs) {
    for (const file of ['.env.local', '.env']) {
      try {
        process.loadEnvFile(path.join(dir, file))
      } catch {
        // Ignore missing/malformed env files; explicit env vars still work.
      }
    }
  }
}

loadEnv()
