import { SignJWT } from 'jose/jwt/sign'
import { jwtVerify } from 'jose/jwt/verify'
import type { AdminSessionUser } from '@swing/shared'

export const ADMIN_COOKIE_NAME = process.env.ADMIN_COOKIE_NAME || 'swing_admin_session'

const DEV_FALLBACK_SECRET = 'swing-admin-dev-session-secret-change-in-production'

function getSessionSecretKey(): Uint8Array {
  const configured = process.env.ADMIN_SESSION_SECRET?.trim()
  if (configured) {
    return new TextEncoder().encode(configured)
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('ADMIN_SESSION_SECRET must be set in production')
  }
  return new TextEncoder().encode(DEV_FALLBACK_SECRET)
}

export function getSessionMaxAgeSeconds(): number {
  const days = Number(process.env.ADMIN_SESSION_MAX_AGE_DAYS)
  const validDays = Number.isFinite(days) && days > 0 ? days : 7
  return Math.floor(validDays * 24 * 60 * 60)
}

export async function signAdminSession(user: AdminSessionUser): Promise<string> {
  const maxAge = getSessionMaxAgeSeconds()
  return new SignJWT({
    uid: user.id,
    username: user.username,
    email: user.email ?? '',
    avatar: user.avatar,
    role: user.role,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(String(user.id))
    .setIssuedAt()
    .setExpirationTime(`${maxAge}s`)
    .sign(getSessionSecretKey())
}

export async function verifyAdminSessionToken(token: string): Promise<AdminSessionUser | null> {
  if (!token) return null
  try {
    const { payload } = await jwtVerify(token, getSessionSecretKey())
    const id = Number(payload.uid ?? payload.sub)
    const role = Number(payload.role)
    if (!Number.isInteger(id) || id <= 0 || role !== 1) {
      return null
    }
    return {
      id,
      username: typeof payload.username === 'string' ? payload.username : `Admin #${id}`,
      email: typeof payload.email === 'string' && payload.email ? payload.email : undefined,
      avatar: typeof payload.avatar === 'string' ? payload.avatar : '',
      role,
    }
  } catch {
    return null
  }
}
