import 'server-only'

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import type { AdminSessionUser } from '@swing/shared'
import { AdminService } from './server-core'
import {
  ADMIN_COOKIE_NAME,
  getSessionMaxAgeSeconds,
  signAdminSession,
  verifyAdminSessionToken,
} from './session'

export async function setAdminSessionCookie(user: AdminSessionUser): Promise<void> {
  const token = await signAdminSession(user)
  const cookieStore = await cookies()
  cookieStore.set(ADMIN_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: getSessionMaxAgeSeconds(),
  })
}

export async function clearAdminSessionCookie(): Promise<void> {
  const cookieStore = await cookies()
  cookieStore.delete(ADMIN_COOKIE_NAME)
}

export async function getAdminSession(): Promise<AdminSessionUser | null> {
  const cookieStore = await cookies()
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value
  if (!token) return null

  const payload = await verifyAdminSessionToken(token)
  if (!payload) return null

  return AdminService.findAdminById(payload.id)
}

export async function requireAdmin(): Promise<AdminSessionUser> {
  const user = await getAdminSession()
  if (!user) {
    redirect('/login')
  }
  return user
}

export async function requireAdminAction(): Promise<AdminSessionUser> {
  const user = await getAdminSession()
  if (!user) {
    throw new Error('登录状态已失效，请重新登录')
  }
  return user
}
