'use server'

import { revalidatePath } from 'next/cache'
import { requireAdminAction } from '@/lib/auth'
import { AdminService } from '@/lib/server-core'
import type { ActionResult } from './home-cards'

export async function togglePostStatusAction(id: number, status: number): Promise<ActionResult> {
  try {
    await requireAdminAction()
    const ok = await AdminService.setPostStatusAdmin(id, status)
    if (!ok) return { ok: false, message: '未找到该动态' }
    revalidatePath('/posts')
    revalidatePath('/')
    return { ok: true, message: status === 1 ? '动态已恢复展示' : '动态已隐藏' }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : '操作失败' }
  }
}

export async function toggleCommentStatusAction(id: number, status: number): Promise<ActionResult> {
  try {
    await requireAdminAction()
    const ok = await AdminService.setCommentStatusAdmin(id, status)
    if (!ok) return { ok: false, message: '未找到该评论' }
    revalidatePath('/posts')
    return { ok: true, message: status === 1 ? '评论已恢复展示' : '评论已隐藏' }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : '操作失败' }
  }
}

export async function toggleCommentReplyStatusAction(
  commentId: number,
  replyIndex: number,
  status: number
): Promise<ActionResult> {
  try {
    await requireAdminAction()
    const ok = await AdminService.setCommentReplyStatusAdmin(commentId, replyIndex, status)
    if (!ok) return { ok: false, message: '未找到该回复' }
    revalidatePath('/posts')
    return { ok: true, message: status === 1 ? '回复已恢复' : '回复已隐藏' }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : '操作失败' }
  }
}
