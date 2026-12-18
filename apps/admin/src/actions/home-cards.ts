'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { normalizeHexColor, parseDateId } from '@swing/shared'
import { requireAdminAction } from '@/lib/auth'
import { AdminService } from '@/lib/server-core'

export interface ActionResult<T = undefined> {
  ok: boolean
  message?: string
  data?: T
}

const krColorSchema = z.object({
  background: z.string().trim().optional(),
  text: z.string().trim().optional(),
})

const krCardSchema = z.object({
  mode: z.enum(['朝', '夕']),
  poetryTitle: z.string().trim().min(1, '请输入诗词标题'),
  author: z.string().trim().min(1, '请输入作者名'),
  dateInput: z.string().trim().min(1, '请选择发布日期'),
  publishImmediately: z.boolean().optional(),
  description: z.string().trim().optional(),
  contentText: z.string().trim().min(1, '请输入诗句内容（每行一句）'),
  image: z.string().trim().optional(),
  side: z.enum(['left', 'right']).default('right'),
  color: krColorSchema.optional(),
  status: z.number().int().min(0).max(1).optional(),
})

function splitLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
}

export async function createKrCardAction(
  input: z.infer<typeof krCardSchema>
): Promise<ActionResult> {
  try {
    await requireAdminAction()
    const parsed = krCardSchema.safeParse(input)
    if (!parsed.success) {
      return { ok: false, message: parsed.error.issues[0]?.message ?? '参数无效' }
    }

    const dateid = parseDateId(parsed.data.dateInput)
    if (!dateid) {
      return { ok: false, message: '日期格式无效，请使用 YYYY-MM-DD' }
    }

    const content = splitLines(parsed.data.contentText)
    if (content.length === 0) {
      return { ok: false, message: '请至少输入一句诗词内容' }
    }

    const normalizedBackground = normalizeHexColor(parsed.data.color?.background)
    if (normalizedBackground === null) {
      return { ok: false, message: '背景色格式无效，请使用 6 位十六进制颜色值（如 #EEE6D4）' }
    }
    const normalizedText = normalizeHexColor(parsed.data.color?.text)
    if (normalizedText === null) {
      return { ok: false, message: '文字颜色格式无效，请使用 6 位十六进制颜色值（如 #242424）' }
    }

    const created = await AdminService.createKrCardAdmin({
      mode: parsed.data.mode,
      poetryTitle: parsed.data.poetryTitle,
      author: parsed.data.author,
      content,
      dateid,
      publishImmediately: parsed.data.publishImmediately,
      description: parsed.data.description,
      image: parsed.data.image || undefined,
      side: parsed.data.side,
      color:
        normalizedBackground || normalizedText
          ? {
              ...(normalizedBackground ? { background: normalizedBackground } : {}),
              ...(normalizedText ? { text: normalizedText } : {}),
            }
          : undefined,
      status: parsed.data.status,
    })

    revalidatePath('/home-cards')
    revalidatePath('/')
    const isFuture = created.publishAtMs > Date.now()
    return {
      ok: true,
      message: isFuture ? '已创建定时五时一刻卡片（到点自动上线）' : '五时一刻卡片已创建并上线',
    }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : '创建失败' }
  }
}

export async function updateKrCardAction(
  cardId: string,
  input: z.infer<typeof krCardSchema>
): Promise<ActionResult> {
  try {
    await requireAdminAction()
    const parsed = krCardSchema.safeParse(input)
    if (!parsed.success) {
      return { ok: false, message: parsed.error.issues[0]?.message ?? '参数无效' }
    }

    const dateid = parseDateId(parsed.data.dateInput)
    if (!dateid) {
      return { ok: false, message: '日期格式无效，请使用 YYYY-MM-DD' }
    }

    const content = splitLines(parsed.data.contentText)
    if (content.length === 0) {
      return { ok: false, message: '请至少输入一句诗词内容' }
    }

    const normalizedBackground = normalizeHexColor(parsed.data.color?.background)
    if (normalizedBackground === null) {
      return { ok: false, message: '背景色格式无效，请使用 6 位十六进制颜色值（如 #EEE6D4）' }
    }
    const normalizedText = normalizeHexColor(parsed.data.color?.text)
    if (normalizedText === null) {
      return { ok: false, message: '文字颜色格式无效，请使用 6 位十六进制颜色值（如 #242424）' }
    }

    const updated = await AdminService.updateKrCardAdmin(cardId, {
      mode: parsed.data.mode,
      poetryTitle: parsed.data.poetryTitle,
      author: parsed.data.author,
      content,
      dateid,
      publishImmediately: parsed.data.publishImmediately,
      description: parsed.data.description ?? '',
      image: parsed.data.image ?? '',
      side: parsed.data.side,
      color: {
        background: normalizedBackground ?? '',
        text: normalizedText ?? '',
      },
      status: parsed.data.status,
    })

    if (!updated) return { ok: false, message: '未找到对应五时一刻卡片' }

    revalidatePath('/home-cards')
    revalidatePath('/')
    return { ok: true, message: '五时一刻卡片已更新' }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : '更新失败' }
  }
}

export async function toggleHomeCardStatusAction(
  cardId: string,
  status: number
): Promise<ActionResult> {
  try {
    await requireAdminAction()
    const updated = await AdminService.setHomeCardStatusAdmin(cardId, status)
    if (!updated) return { ok: false, message: '未找到对应首页卡片' }
    revalidatePath('/home-cards')
    revalidatePath('/')
    return { ok: true, message: status === 1 ? '卡片已启用' : '卡片已下线' }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : '操作失败' }
  }
}

export async function deleteHomeCardAction(cardId: string): Promise<ActionResult> {
  try {
    await requireAdminAction()
    const deleted = await AdminService.deleteHomeCardAdmin(cardId)
    if (!deleted) return { ok: false, message: '卡片不存在' }
    revalidatePath('/home-cards')
    revalidatePath('/')
    return { ok: true, message: '卡片已删除' }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : '删除失败' }
  }
}
