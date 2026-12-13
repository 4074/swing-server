'use server'

import { redirect } from 'next/navigation'
import { clearAdminSessionCookie, setAdminSessionCookie } from '@/lib/auth'
import { AdminService } from '@/lib/server-core'

export interface LoginActionState {
  error?: string
}

export async function loginAction(
  _prevState: LoginActionState,
  formData: FormData
): Promise<LoginActionState> {
  const identifier = String(formData.get('identifier') ?? '').trim()
  const password = String(formData.get('password') ?? '')
  const nextPath = String(formData.get('next') ?? '/').trim()

  if (!identifier || !password) {
    return { error: '请输入管理员账号与密码' }
  }

  let admin
  try {
    admin = await AdminService.authenticateAdmin(identifier, password)
  } catch (error) {
    console.error('[admin] login error:', error)
    return { error: '无法连接数据库或校验失败，请检查 MongoDB 配置' }
  }

  if (!admin) {
    return { error: '账号或密码错误，或该账号不具备管理员权限（role=1）' }
  }

  await setAdminSessionCookie(admin)
  const safeTarget = nextPath.startsWith('/') && !nextPath.startsWith('//') ? nextPath : '/'
  redirect(safeTarget)
}

export async function logoutAction(): Promise<void> {
  await clearAdminSessionCookie()
  redirect('/login')
}
