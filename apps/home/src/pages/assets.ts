import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Context } from 'hono'

const CURRENT_DIR = path.dirname(fileURLToPath(import.meta.url))

const PUBLIC_IMAGES_CANDIDATES = [
  path.resolve(CURRENT_DIR, '../public/images'),
  path.resolve(CURRENT_DIR, '../../public/images'),
  path.resolve(process.cwd(), 'public/images'),
  path.resolve(process.cwd(), 'apps/home/public/images'),
]

const MIME_TYPES: Record<string, string> = {
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
}

const SAFE_FILENAME_RE = /^[a-zA-Z0-9._-]+$/

function resolvePublicImagesDir(): string | null {
  for (const candidate of PUBLIC_IMAGES_CANDIDATES) {
    if (existsSync(candidate)) {
      return candidate
    }
  }
  return null
}

const publicImagesDir = resolvePublicImagesDir()

export async function servePublicImage(c: Context, filename: string): Promise<Response> {
  if (!publicImagesDir || !SAFE_FILENAME_RE.test(filename) || filename.includes('..')) {
    return c.text('Not Found', 404)
  }

  const ext = path.extname(filename).toLowerCase()
  const contentType = MIME_TYPES[ext]
  if (!contentType) {
    return c.text('Not Found', 404)
  }

  const filePath = path.join(publicImagesDir, path.basename(filename))
  try {
    const data = await readFile(filePath)
    return new Response(data, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=604800',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch {
    return c.text('Not Found', 404)
  }
}
