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

const krPreSchema = z.object({
  mode: z.enum(['朝', '夕']),
  title: z.string().trim().min(1, '请输入诗词标题'),
  author: z.string().trim().min(1, '请输入作者名'),
  dateInput: z.string().trim().min(1, '请选择排期日期'),
  contentText: z.string().trim().min(1, '请输入诗句内容（每行一句）'),
  image: z.string().trim().optional(),
  side: z.enum(['left', 'right']).default('right'),
  color: z.string().trim().optional(),
  status: z.number().int().min(0).max(1).optional(),
})

function splitLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
}

export async function createKrPreAction(input: z.infer<typeof krPreSchema>): Promise<ActionResult> {
  try {
    await requireAdminAction()
    const parsed = krPreSchema.safeParse(input)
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

    const normalizedColor = normalizeHexColor(parsed.data.color)
    if (normalizedColor === null) {
      return { ok: false, message: '背景色格式无效，请使用 6 位十六进制颜色值（如 #EEE6D4）' }
    }

    await AdminService.createHomeKrPreAdmin({
      mode: parsed.data.mode,
      title: parsed.data.title,
      author: parsed.data.author,
      content,
      dateid,
      image: parsed.data.image || undefined,
      side: parsed.data.side,
      color: normalizedColor,
    })

    revalidatePath('/home-cards')
    revalidatePath('/')
    return { ok: true, message: '排期卡片已创建' }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : '创建失败' }
  }
}

export async function updateKrPreAction(
  id: number,
  input: z.infer<typeof krPreSchema>
): Promise<ActionResult> {
  try {
    await requireAdminAction()
    const parsed = krPreSchema.safeParse(input)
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

    const normalizedColor = normalizeHexColor(parsed.data.color)
    if (normalizedColor === null) {
      return { ok: false, message: '背景色格式无效，请使用 6 位十六进制颜色值（如 #EEE6D4）' }
    }

    const updated = await AdminService.updateHomeKrPreAdmin(id, {
      mode: parsed.data.mode,
      title: parsed.data.title,
      author: parsed.data.author,
      content,
      dateid,
      image: parsed.data.image ?? '',
      side: parsed.data.side,
      color: normalizedColor ?? '',
      status: parsed.data.status,
    })

    if (!updated) return { ok: false, message: '未找到对应排期记录' }

    revalidatePath('/home-cards')
    revalidatePath('/')
    return { ok: true, message: '排期已更新' }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : '更新失败' }
  }
}

export async function deleteKrPreAction(id: number): Promise<ActionResult> {
  try {
    await requireAdminAction()
    const deleted = await AdminService.deleteHomeKrPreAdmin(id)
    if (!deleted) return { ok: false, message: '记录不存在或已被删除' }
    revalidatePath('/home-cards')
    revalidatePath('/')
    return { ok: true, message: '排期已删除' }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : '删除失败' }
  }
}

export async function publishKrPreAction(id: number): Promise<ActionResult> {
  try {
    await requireAdminAction()
    const card = await AdminService.publishHomeKrPreAdmin(id)
    revalidatePath('/home-cards')
    revalidatePath('/')
    return { ok: true, message: `已发布为首页卡片 #${card.id}` }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : '发布失败' }
  }
}

export async function toggleHomeCardStatusAction(
  id: number,
  status: number
): Promise<ActionResult> {
  try {
    await requireAdminAction()
    const updated = await AdminService.setHomeCardStatusAdmin(id, status)
    if (!updated) return { ok: false, message: '未找到对应首页卡片' }
    revalidatePath('/home-cards')
    revalidatePath('/')
    return { ok: true, message: status === 1 ? '卡片已上线' : '卡片已下线' }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : '操作失败' }
  }
}

export async function deleteHomeCardAction(id: number): Promise<ActionResult> {
  try {
    await requireAdminAction()
    const deleted = await AdminService.deleteHomeCardAdmin(id)
    if (!deleted) return { ok: false, message: '卡片不存在' }
    revalidatePath('/home-cards')
    revalidatePath('/')
    return { ok: true, message: '卡片已删除' }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : '删除失败' }
  }
}
