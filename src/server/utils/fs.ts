import fs from 'node:fs'
import path from 'node:path'

const cache = new Map<string, unknown>()

/** Resolve a data path against the project root (cwd when Next.js runs). */
export function resolveDataPath(relativePath: string): string {
  return path.isAbsolute(relativePath)
    ? relativePath
    : path.join(process.cwd(), /* turbopackIgnore: true */ relativePath)
}

/** Read and parse a JSON file once, caching the parsed value per process. */
export function readJsonData<T>(relativePath: string): T {
  const fullPath = resolveDataPath(relativePath)
  if (cache.has(fullPath)) {
    return cache.get(fullPath) as T
  }

  const parsed = JSON.parse(fs.readFileSync(fullPath, 'utf8')) as T
  cache.set(fullPath, parsed)
  return parsed
}

/** Like `readJsonData`, but returns `undefined` when the file does not exist. */
export function tryReadJsonData<T>(relativePath: string): T | undefined {
  const fullPath = resolveDataPath(relativePath)
  if (!fs.existsSync(fullPath)) return undefined
  return readJsonData<T>(relativePath)
}

/** Read a text file from disk (cached). */
export function readTextData(relativePath: string): string {
  const fullPath = resolveDataPath(relativePath)
  if (cache.has(fullPath)) {
    return cache.get(fullPath) as string
  }

  const content = fs.readFileSync(fullPath, 'utf8')
  cache.set(fullPath, content)
  return content
}

export function fileExists(relativePath: string): boolean {
  return fs.existsSync(resolveDataPath(relativePath))
}
