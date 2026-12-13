'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import type { UserActivitySummaryDTO, UserAdminDTO } from '@swing/shared'
import { requireAdminAction } from '@/lib/auth'
import { AdminService } from '@/lib/server-core'
import type { ActionResult } from './home-cards'

const updateUserSchema = z.object({
  uid: z.number().int().positive(),
  role: z.number().int().min(0).max(1),
  status: z.number().int().min(0).max(1),
  level: z.number().int().min(1).max(99),
  signature: z.string().max(200),
})

export async function updateUserAction(
  input: z.infer<typeof updateUserSchema>
): Promise<ActionResult> {
  try {
    const admin = await requireAdminAction()
    const parsed = updateUserSchema.safeParse(input)
    if (!parsed.success) {
      return { ok: false, message: parsed.error.issues[0]?.message ?? '参数无效' }
    }

    const updated = await AdminService.updateUserAdmin(parsed.data.uid, admin.id, {
      role: parsed.data.role,
      status: parsed.data.status,
      level: parsed.data.level,
      signature: parsed.data.signature,
    })

    if (!updated) return { ok: false, message: '未找到该用户' }

    revalidatePath('/users')
    revalidatePath('/')
    return { ok: true, message: '用户信息已更新' }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : '更新失败' }
  }
}

export async function fetchUserDetailAction(
  uid: number
): Promise<ActionResult<{ user: UserAdminDTO; activity: UserActivitySummaryDTO }>> {
  try {
    await requireAdminAction()
    const detail = await AdminService.getUserDetailAdmin(uid)
    if (!detail) return { ok: false, message: '未找到该用户' }
    return { ok: true, data: detail }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : '加载用户详情失败' }
  }
}
