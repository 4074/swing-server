'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { POETRY_MODIFY_STATUS } from '@swing/shared'
import { requireAdminAction } from '@/lib/auth'
import { AdminService } from '@/lib/server-core'
import type { ActionResult } from './home-cards'

const reviewSchema = z.object({
  id: z.number().int().positive(),
  status: z.enum([
    POETRY_MODIFY_STATUS.PENDING,
    POETRY_MODIFY_STATUS.RESOLVED,
    POETRY_MODIFY_STATUS.IGNORED,
  ]),
  replyContent: z.string().trim().optional(),
  applyPoetryEdit: z.boolean().optional(),
  poetryTitle: z.string().trim().optional(),
  poetryAuthor: z.string().trim().optional(),
  poetryDynasty: z.string().trim().optional(),
  poetryDesc: z.string().trim().optional(),
  poetryParagraphsText: z.string().optional(),
})

export async function reviewPoetryModifyAction(
  input: z.infer<typeof reviewSchema>
): Promise<ActionResult> {
  try {
    const admin = await requireAdminAction()
    const parsed = reviewSchema.safeParse(input)
    if (!parsed.success) {
      return { ok: false, message: parsed.error.issues[0]?.message ?? '参数无效' }
    }

    const data = parsed.data
    const poetryPatch = data.applyPoetryEdit
      ? {
          title: data.poetryTitle,
          author: data.poetryAuthor,
          dynasty: data.poetryDynasty,
          desc: data.poetryDesc,
          paragraphs:
            data.poetryParagraphsText !== undefined
              ? data.poetryParagraphsText
                  .split(/\r?\n/)
                  .map((s) => s.trim())
                  .filter(Boolean)
              : undefined,
        }
      : undefined

    const ok = await AdminService.reviewPoetryModifyAdmin({
      id: data.id,
      adminUid: admin.id,
      status: data.status,
      replyContent: data.replyContent,
      poetryPatch,
    })

    if (!ok) return { ok: false, message: '未找到该勘误记录' }

    revalidatePath('/poetry-modifies')
    revalidatePath('/poetry')
    revalidatePath('/')
    return {
      ok: true,
      message: data.applyPoetryEdit ? '已审核并同步更新诗词内容' : '审核结果已保存',
    }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : '操作失败' }
  }
}
