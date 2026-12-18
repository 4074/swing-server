export const DYNASTIES = [
  '先秦',
  '两汉',
  '魏晋',
  '南北',
  '隋',
  '唐',
  '五代',
  '宋',
  '金',
  '元',
  '明',
  '清',
] as const

export type Dynasty = (typeof DYNASTIES)[number]

export const KR_MODES = ['朝', '夕'] as const
export type KrMode = (typeof KR_MODES)[number]

export const KR_SIDES = ['left', 'right'] as const
export type KrSide = (typeof KR_SIDES)[number]

export const KR_SIDE_LABELS: Record<KrSide, string> = {
  left: '左侧',
  right: '右侧',
}

export const HEX_COLOR_REGEX = /^#?[0-9a-fA-F]{6}$/

export interface KrColor {
  background?: string
  text?: string
}

/**
 * Normalize a 6-digit hex color string (e.g. `eee6d4` or `#eee6d4`) into `#EEE6D4`.
 * Returns `undefined` for empty/blank input and `null` when invalid.
 */
export function normalizeHexColor(input: string | null | undefined): string | undefined | null {
  if (input == null) return undefined
  const trimmed = input.trim()
  if (!trimmed) return undefined
  if (!HEX_COLOR_REGEX.test(trimmed)) return null
  const hex = trimmed.startsWith('#') ? trimmed.slice(1) : trimmed
  return `#${hex.toUpperCase()}`
}

/**
 * Read `color` from a Kr card `data` object (supports both `{ background, text }`
 * and legacy plain hex string values, which map to `{ background }`).
 */
export function extractKrColor(raw: unknown): KrColor {
  if (typeof raw === 'string') {
    const background = normalizeHexColor(raw)
    return background ? { background } : {}
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {}
  }
  const record = raw as Record<string, unknown>
  const result: KrColor = {}
  if (typeof record.background === 'string') {
    const background = normalizeHexColor(record.background)
    if (background) result.background = background
  }
  if (typeof record.text === 'string') {
    const text = normalizeHexColor(record.text)
    if (text) result.text = text
  }
  return result
}

export const USER_ROLE = {
  USER: 0,
  ADMIN: 1,
} as const
export type UserRole = (typeof USER_ROLE)[keyof typeof USER_ROLE]

export const USER_ROLE_LABELS: Record<number, string> = {
  [USER_ROLE.USER]: '普通用户',
  [USER_ROLE.ADMIN]: '管理员',
}

export const USER_STATUS = {
  ACTIVE: 0,
  DISABLED: 1,
} as const
export type UserStatus = (typeof USER_STATUS)[keyof typeof USER_STATUS]

export const USER_STATUS_LABELS: Record<number, string> = {
  [USER_STATUS.ACTIVE]: '正常',
  [USER_STATUS.DISABLED]: '已禁用',
}

export const HOME_CARD_STATUS = {
  OFFLINE: 0,
  ONLINE: 1,
} as const

export const HOME_CARD_TYPE = {
  KR: 'kr',
  READ_RANK: 'readRank',
  HOT_POST: 'hotPost',
} as const
export type HomeCardType = (typeof HOME_CARD_TYPE)[keyof typeof HOME_CARD_TYPE]

export const HOME_CARD_TYPE_LABELS: Record<string, string> = {
  [HOME_CARD_TYPE.KR]: '五时一刻',
  [HOME_CARD_TYPE.READ_RANK]: '阅读排行',
  [HOME_CARD_TYPE.HOT_POST]: '热帖推荐',
}

export const POST_STATUS = {
  HIDDEN: 0,
  PUBLISHED: 1,
} as const

export const COMMENT_STATUS = {
  HIDDEN: 0,
  PUBLISHED: 1,
} as const

export const POETRY_STATUS = {
  HIDDEN: 0,
  PUBLISHED: 1,
} as const

export const POETRY_MODIFY_STATUS = {
  PENDING: '待处理',
  RESOLVED: '已处理',
  IGNORED: '已忽略',
} as const
export type PoetryModifyStatus =
  (typeof POETRY_MODIFY_STATUS)[keyof typeof POETRY_MODIFY_STATUS]
