import fs from 'node:fs/promises'
import path from 'node:path'
import crypto from 'node:crypto'
import { NextResponse } from 'next/server'
import { upload } from '@swing/core/utils/cos'
import { requireAdminAction } from '@/lib/auth'
import { config } from '@/lib/server-core'

const MAX_FILE_SIZE = 10 * 1024 * 1024 // 10 MB

const MIME_EXT_MAP: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
}

function resolveImageExt(file: File): string {
  const fromName = path.extname(file.name).toLowerCase()
  if (/^\.(jpe?g|png|webp|gif)$/.test(fromName)) {
    return fromName === '.jpeg' ? '.jpg' : fromName
  }
  return MIME_EXT_MAP[file.type] ?? '.jpg'
}

export async function POST(request: Request) {
  try {
    await requireAdminAction()
  } catch {
    return NextResponse.json({ status: false, message: '未授权，请重新登录' }, { status: 401 })
  }

  if (!config.cos.enabled) {
    return NextResponse.json(
      { status: false, message: '未配置腾讯云 COS（COS_SECRET_ID / COS_SECRET_KEY）' },
      { status: 400 }
    )
  }

  let tempPath = ''
  try {
    const formData = await request.formData()
    const file = formData.get('file')
    const folder =
      String(formData.get('folder') ?? 'kr').replace(/[^a-zA-Z0-9_-]/g, '') || 'kr'

    if (!(file instanceof File)) {
      return NextResponse.json(
        { status: false, message: '请选择需要上传的图片文件' },
        { status: 400 }
      )
    }
    if (!file.type.startsWith('image/')) {
      return NextResponse.json(
        { status: false, message: '仅支持上传图片格式文件（JPG/PNG/WebP/GIF）' },
        { status: 400 }
      )
    }
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { status: false, message: '图片大小不能超过 10MB' },
        { status: 400 }
      )
    }

    const ext = resolveImageExt(file)
    const filename = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`
    await fs.mkdir(config.paths.uploadDir, { recursive: true })
    tempPath = path.join(config.paths.uploadDir, filename)

    const buffer = Buffer.from(await file.arrayBuffer())
    await fs.writeFile(tempPath, buffer)

    const key = `${folder}/${filename}`
    const result = await upload(key, tempPath)
    if (result.statusCode !== 200) {
      return NextResponse.json(
        { status: false, message: `COS 上传失败（状态码 ${result.statusCode}）` },
        { status: 502 }
      )
    }

    const baseUrl = config.cos.url.endsWith('/') ? config.cos.url : `${config.cos.url}/`
    const url = result.Location
      ? result.Location.startsWith('http')
        ? result.Location
        : `https://${result.Location}`
      : `${baseUrl}${key}`

    return NextResponse.json({ status: true, url, key })
  } catch (error) {
    console.error('[admin/upload] failed:', error)
    return NextResponse.json(
      { status: false, message: error instanceof Error ? error.message : '上传失败' },
      { status: 500 }
    )
  } finally {
    if (tempPath) {
      await fs.unlink(tempPath).catch(() => undefined)
    }
  }
}
