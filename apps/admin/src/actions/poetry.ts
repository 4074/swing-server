'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { requireAdminAction } from '@/lib/auth'
import { AdminService } from '@/lib/server-core'
import type { ActionResult } from './home-cards'

const updatePoetrySchema = z.object({
  poetryId: z.string().min(1),
  title: z.string().trim().min(1, '标题不能为空'),
  author: z.string().trim().min(1, '作者不能为空'),
  dynasty: z.string().trim(),
  desc: z.string().trim(),
  paragraphsText: z.string(),
  tagsText: z.string(),
  translateText: z.string(),
  annotateText: z.string(),
  appreciationText: z.string(),
  status: z.number().int().min(0).max(1),
})

function splitLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
}

export async function updatePoetryAction(
  input: z.infer<typeof updatePoetrySchema>
): Promise<ActionResult> {
  try {
    await requireAdminAction()
    const parsed = updatePoetrySchema.safeParse(input)
    if (!parsed.success) {
      return { ok: false, message: parsed.error.issues[0]?.message ?? '参数无效' }
    }

    const d = parsed.data
    const updated = await AdminService.updatePoetryAdmin(d.poetryId, {
      title: d.title,
      author: d.author,
      dynasty: d.dynasty,
      desc: d.desc,
      paragraphs: splitLines(d.paragraphsText),
      tags: d.tagsText
        .split(/[,，\s]+/)
        .map((t) => t.trim())
        .filter(Boolean),
      translate: splitLines(d.translateText),
      annotate: splitLines(d.annotateText),
      appreciation: splitLines(d.appreciationText),
      status: d.status,
    })

    if (!updated) return { ok: false, message: '未找到该诗词' }

    revalidatePath('/poetry')
    revalidatePath('/poetry-modifies')
    return { ok: true, message: '诗词信息已更新' }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : '保存失败' }
  }
}
