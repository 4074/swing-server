import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import { config } from '@swing/core/config'
import { ApiError } from './response'
import type { UploadedFile } from './types'

export interface ParsedRequest {
  query: Record<string, string | string[]>
  body: Record<string, unknown>
  files: UploadedFile[]
}

function parseQuery(url: URL): Record<string, string | string[]> {
  const query: Record<string, string | string[]> = {}
  for (const key of new Set(url.searchParams.keys())) {
    const values = url.searchParams.getAll(key)
    query[key] = values.length > 1 ? values : (values[0] as string)
  }
  return query
}

async function readJsonBody(request: Request): Promise<Record<string, unknown>> {
  const text = await request.text()
  if (!text) return {}

  try {
    const parsed: unknown = JSON.parse(text)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {}
  } catch {
    throw new ApiError(400, 'Bad Request')
  }
}

async function parseMultipart(
  request: Request,
  query: Record<string, string | string[]>
): Promise<ParsedRequest> {
  let form: FormData
  try {
    form = await request.formData()
  } catch {
    throw new ApiError(400, 'Bad Request')
  }

  const body: Record<string, unknown> = {}
  const files: UploadedFile[] = []

  await fs.mkdir(config.paths.uploadDir, { recursive: true })

  for (const [fieldName, value] of form.entries()) {
    if (typeof value === 'string') {
      body[fieldName] = value
      continue
    }

    // Formidable (used by the original koa-body) generated names like
    // `upload_ab12cd34`; upload handlers strip the `upload_` prefix.
    const tempName = 'upload_' + crypto.randomBytes(8).toString('hex')
    const filePath = path.join(config.paths.uploadDir, tempName)
    const buffer = Buffer.from(await value.arrayBuffer())
    await fs.writeFile(filePath, buffer)

    files.push({
      fieldName,
      filename: value.name || tempName,
      mimeType: value.type || 'application/octet-stream',
      path: filePath,
      size: value.size,
    })
  }

  return { query, body, files }
}

/**
 * Parse a request into query values, body values and uploaded files.
 * Mirrors the original koa-body / koa-bodyparser setup.
 */
export async function parseRequest(request: Request): Promise<ParsedRequest> {
  const url = new URL(request.url)
  const query = parseQuery(url)

  const method = request.method.toUpperCase()
  if (method === 'GET' || method === 'HEAD') {
    return { query, body: {}, files: [] }
  }

  const contentType = request.headers.get('content-type') ?? ''

  if (contentType.includes('multipart/form-data')) {
    return parseMultipart(request, query)
  }

  if (contentType.includes('application/x-www-form-urlencoded')) {
    const text = await request.text()
    const body: Record<string, unknown> = {}
    for (const [key, value] of new URLSearchParams(text)) {
      body[key] = value
    }
    return { query, body, files: [] }
  }

  // Default to JSON parsing (also covers missing content-type with a JSON body).
  return { query, body: await readJsonBody(request), files: [] }
}
