import { MobileCode, User, type UserDefaultInfo } from '@/server/models'
import { config } from '@/server/config'
import Utils from '@/server/utils/utils'
import { sendWithParam } from '@/server/utils/qcloudsms'

export interface LoginParams {
  email: string
  password: string
}

export interface SignupParams {
  mobile: string
  code: string
}

export interface SocialLoginData {
  [key: string]: unknown
}

/** Find a user by its numeric business id. */
export async function findById(id: number) {
  return User.findOne({ id }).exec()
}

/** Email + password login. Throws user-facing Chinese error messages. */
export async function login(params: LoginParams): Promise<UserDefaultInfo> {
  const user = await User.findOne({ email: params.email }).exec()
  if (!user) {
    throw new Error('用户不存在')
  }

  if (!user.authenticate(params.password)) {
    throw new Error('密码错误')
  }

  const info = user.getDefaultInfo()
  user.updateLoginLastTime()
  return info
}

/** Mobile + verification code signup (creates a user on first use). */
export async function signup(params: SignupParams) {
  const time = new Date().getTime() - 10 * 60 * 1000
  const { mobile, code } = params

  const hasCode = await MobileCode.findOne({
    mobile: Number(mobile),
    code: Number(code),
    time: { $gt: time },
  }).exec()
  if (!hasCode) {
    throw new Error('请输入正确的验证码')
  }

  let user = await User.findOne({ mobile: Number(params.mobile) }).exec()
  if (!user) {
    user = await User.create({
      username: '佚名_' + Utils.getRandomString(6),
      mobile: Number(params.mobile),
    })
  }
  return user
}

export async function findAdmin() {
  const user = await User.findOne({ role: 1 }).exec()
  if (user) {
    return user.toLite()
  }
  return undefined
}

/**
 * Persist a single profile field. Guards username / password / mobile updates
 * with the same rules as the original service.
 */
export async function saveUserInfo(
  id: number,
  key: string,
  value: string,
  old?: string
) {
  const user = await User.findOne({ id }).exec()
  if (!user) return undefined

  if (key === 'username') {
    const second = 30 * 24 * 3600 * 1000
    if (user.usernameUpdateAt) {
      const editableDate = new Date(user.usernameUpdateAt + second)
      if (new Date() < editableDate) {
        throw new Error(
          `下次可修改时间为${editableDate.getMonth() + 1}月${editableDate.getDate()}日`
        )
      }
    }

    const userWithName = await User.findOne({ username: value, status: 1 }).exec()
    if (userWithName) {
      throw new Error('用户名已存在')
    }

    user.set(key, value)
    user.usernameUpdateAt = new Date().getTime()
    return user.save()
  }

  if (key === 'password') {
    if (user.authenticate(old)) {
      user.set(key, value)
      return user.save()
    }
    throw new Error('旧密码错误')
  }

  if (key === 'mobile') {
    const time = new Date().getTime() - 10 * 60 * 1000
    const hasMobile = await User.findOne({ mobile: Number(value) }).exec()
    if (hasMobile) {
      throw new Error('手机号码已被绑定，换个号码试试～')
    }

    const hasCode = await MobileCode.findOne({
      mobile: Number(value),
      code: Number(old),
      time: { $gt: time },
    }).exec()
    if (!hasCode) {
      throw new Error('请输入正确的验证码')
    }
    user.set(key, value)
    return user.save()
  }

  user.set(key, value)
  return user.save()
}

/** Create and send a login/verification code via Tencent Cloud SMS. */
export async function sendCode(mobile: string) {
  const time = new Date().getTime() - 60000
  const recent = await MobileCode.findOne({ mobile: Number(mobile), time: { $gt: time } }).exec()
  if (recent) {
    return false
  }

  const codeDoc = await createCode(mobile)
  if (!codeDoc) {
    return false
  }

  return sendWithParam({
    phoneNumber: mobile,
    templateId: config.sms.templateId,
    params: [codeDoc.code, 10],
    sign: config.sms.sign,
  })
}

export async function createCode(mobile: string, length = 4) {
  let number = 0
  while (!number || number < 0.1) {
    number = Math.random()
  }
  const code = parseInt(String(number).substr(2, length))
  return MobileCode.create({
    mobile: Number(mobile),
    code,
    time: new Date().getTime(),
  })
}

/* -------------------------------------------------------------------------- */
/*                              social login                                  */
/* -------------------------------------------------------------------------- */

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url, { signal: AbortSignal.timeout(10000) })
  const text = await response.text()
  let parsed: unknown
  try {
    parsed = text ? JSON.parse(text) : {}
  } catch {
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} ${response.statusText}`)
    }
    throw new Error('第三方登录服务返回格式异常')
  }
  if (!response.ok) {
    const errObj = parsed as { error?: string; errmsg?: string; msg?: string }
    const detail = errObj.error || errObj.errmsg || errObj.msg
    throw new Error(detail || `HTTP ${response.status} ${response.statusText}`)
  }
  return parsed as T
}

function normalizeHttpsUrl(url?: string): string | undefined {
  if (!url) return undefined
  const trimmed = url.trim()
  if (!trimmed) return undefined
  if (trimmed.startsWith('http://')) {
    return 'https://' + trimmed.slice('http://'.length)
  }
  return trimmed
}

interface WechatAccessTokenResponse {
  access_token?: string
  expires_in?: number
  refresh_token?: string
  openid?: string
  scope?: string
  unionid?: string
  errcode?: number
  errmsg?: string
}

interface WechatUser {
  openid: string
  nickname?: string
  sex?: number
  province?: string
  city?: string
  country?: string
  headimgurl?: string
  unionid?: string
  errcode?: number
  errmsg?: string
}

interface WeiboUser {
  id?: number | string
  name?: string
  avatar_hd?: string
  avatar_large?: string
  cover_image_phone?: string
  gender?: string
  location?: string
  year?: string
  error?: string
  error_code?: number
}

interface QQUser {
  ret?: number
  msg?: string
  nickname?: string
  figureurl_qq?: string
  figureurl_qq_1?: string
  figureurl_qq_2?: string
  gender?: string
  province?: string
  city?: string
  year?: string
}

export async function loginWithSocial(type: string, data: SocialLoginData) {
  const normalized = type.trim().toLowerCase()
  if (normalized === 'weixin' || normalized === 'wechat') {
    return loginWithWechat(data)
  }
  if (normalized === 'qq') {
    return loginWithQQ(data)
  }
  if (normalized === 'weibo') {
    return loginWithWeibo(data)
  }
  if (normalized === 'apple') {
    return loginWithApple(data)
  }
  throw new Error('不支持的登录方式')
}

async function loginWithApple(data: SocialLoginData) {
  const uid = String(data.uid ?? '').trim()
  if (!uid) {
    throw new Error('Apple 授权参数缺失')
  }

  let user = await User.findOne({ from: 'apple', from_id: uid }).exec()
  if (user) {
    user.updateLoginLastTime()
    return user
  }

  const rawName = typeof data.username === 'string' ? data.username.trim() : ''
  const username = await uniqueUsername(rawName || '佚名_' + Utils.getRandomString(6))
  const info: Record<string, unknown> = {
    username,
    from: 'apple',
    from_id: uid,
    last_login_at: new Date(),
  }
  if (data.email && typeof data.email === 'string') {
    info.email = data.email.trim()
  }

  user = await User.create(info)
  return user
}

async function loginWithWechat(data: SocialLoginData) {
  const code = String(data.code ?? '').trim()
  if (!code) {
    throw new Error('微信授权参数缺失')
  }

  const { appId, appSecret } = config.social.wechat
  if (!appId || !appSecret) {
    throw new Error('服务端未配置微信登录凭证')
  }

  const tokenUrl =
    'https://api.weixin.qq.com/sns/oauth2/access_token?' +
    Utils.createQueryString({
      appid: appId,
      secret: appSecret,
      code,
      grant_type: 'authorization_code',
    })

  const tokenRes = await fetchJson<WechatAccessTokenResponse>(tokenUrl)
  if (tokenRes.errcode || !tokenRes.access_token || !tokenRes.openid) {
    throw new Error(tokenRes.errmsg || '微信授权失败')
  }

  const candidateIds = Array.from(
    new Set([tokenRes.unionid, tokenRes.openid].filter((v): v is string => Boolean(v)))
  )
  let user = await User.findOne({ from: 'weixin', from_id: { $in: candidateIds } }).exec()
  if (user) {
    user.updateLoginLastTime()
    return user
  }

  const profileUrl =
    'https://api.weixin.qq.com/sns/userinfo?' +
    Utils.createQueryString({
      access_token: tokenRes.access_token,
      openid: tokenRes.openid,
      lang: 'zh_CN',
    })

  const profile = await fetchJson<WechatUser>(profileUrl)
  if (profile.errcode) {
    throw new Error(profile.errmsg || '获取微信用户信息失败')
  }

  const fromId = profile.unionid || tokenRes.unionid || tokenRes.openid
  const userInfo: Record<string, unknown> = {
    username: await uniqueUsername(profile.nickname || ''),
    sex: profile.sex === 2 ? '女' : profile.sex === 1 ? '男' : '',
    location: [profile.province, profile.city].filter(Boolean).join(' - '),
    from: 'weixin',
    from_id: fromId,
    last_login_at: new Date(),
  }
  const avatar = normalizeHttpsUrl(profile.headimgurl)
  if (avatar) {
    userInfo.avatar = avatar
  }

  user = await User.create(userInfo)
  return user
}

async function loginWithWeibo(data: SocialLoginData) {
  const userID = String(data.userID ?? data.uid ?? '').trim()
  const accessToken = String(data.accessToken ?? data.access_token ?? '').trim()
  if (!userID || !accessToken) {
    throw new Error('微博授权参数缺失')
  }

  const url =
    'https://api.weibo.com/2/users/show.json?' +
    Utils.createQueryString({
      uid: userID,
      access_token: accessToken,
    })

  const json = await fetchJson<WeiboUser>(url)
  if (json.error || json.error_code || !json.id) {
    throw new Error(json.error || '微博授权验证失败')
  }
  if (String(json.id) !== userID) {
    throw new Error('微博授权用户信息不匹配')
  }

  let user = await User.findOne({ from: 'weibo', from_id: userID }).exec()
  if (user) {
    user.updateLoginLastTime()
    return user
  }

  const userInfo: Record<string, unknown> = {
    username: await uniqueUsername(json.name || ''),
    sex: json.gender === 'f' ? '女' : json.gender === 'm' ? '男' : '',
    location: (json.location || '').split(' ').filter(Boolean).join(' - '),
    from: 'weibo',
    from_id: String(json.id),
    last_login_at: new Date(),
  }
  const avatar = normalizeHttpsUrl(json.avatar_hd || json.avatar_large)
  if (avatar) {
    userInfo.avatar = avatar
  }
  const cover = normalizeHttpsUrl(json.cover_image_phone)
  if (cover) {
    userInfo.cover = cover
  }

  user = await User.create(userInfo)
  return user
}

async function loginWithQQ(data: SocialLoginData) {
  const openid = String(data.openid ?? '').trim()
  const accessToken = String(data.access_token ?? data.accessToken ?? '').trim()
  if (!openid || !accessToken) {
    throw new Error('QQ授权参数缺失')
  }

  const url =
    'https://graph.qq.com/user/get_user_info?' +
    Utils.createQueryString({
      access_token: accessToken,
      openid,
      oauth_consumer_key: config.social.qq.id,
    })

  const json = await fetchJson<QQUser>(url)
  if (json.ret !== undefined && json.ret !== 0) {
    throw new Error(json.msg || 'QQ授权验证失败')
  }

  let user = await User.findOne({ from: 'qq', from_id: openid }).exec()
  if (user) {
    user.updateLoginLastTime()
    return user
  }

  const userInfo: Record<string, unknown> = {
    username: await uniqueUsername(json.nickname || ''),
    sex: json.gender || '',
    location: [json.province, json.city].filter(Boolean).join(' - '),
    birthday: json.year ? `${json.year}-01-01` : '',
    from: 'qq',
    from_id: openid,
    last_login_at: new Date(),
  }
  const avatar = normalizeHttpsUrl(json.figureurl_qq_2 || json.figureurl_qq || json.figureurl_qq_1)
  if (avatar) {
    userInfo.avatar = avatar
  }

  user = await User.create(userInfo)
  return user
}

/** Normalize a social display name to satisfy the 2..16 char username schema rule. */
export function sanitizeSocialUsername(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed) {
    return '诗友_' + Utils.getRandomString(6)
  }
  if (trimmed.length < 2) {
    return trimmed + '_' + Utils.getRandomString(4)
  }
  if (trimmed.length > 16) {
    return trimmed.slice(0, 16)
  }
  return trimmed
}

/** Append a random suffix until the desired username is free (always within 2..16 chars). */
async function uniqueUsername(username: string): Promise<string> {
  const base = sanitizeSocialUsername(username)
  let candidate = base
  let has = await User.findOne({ username: candidate }).exec()

  while (has) {
    const prefix = base.slice(0, 11)
    candidate = prefix + '_' + Utils.getRandomString(4)
    has = await User.findOne({ username: candidate }).exec()
  }

  return candidate
}
