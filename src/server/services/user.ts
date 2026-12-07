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
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} ${response.statusText}`)
  }
  return (await response.json()) as T
}

interface WeiboUser {
  id: number
  name: string
  avatar_hd?: string
  avatar_large?: string
  cover_image_phone?: string
  gender?: string
  location?: string
  year?: string
}

interface QQUser {
  nickname: string
  figureurl_qq: string
  gender: string
  province: string
  city?: string
  year?: string
}

export async function loginWithSocial(type: string, data: SocialLoginData) {
  if (type === 'QQ') {
    return loginWithQQ(data)
  }
  if (type === 'Weibo') {
    return loginWithWeibo(data)
  }
  if (type === 'Apple') {
    return loginWithApple(data)
  }
  return undefined
}

async function loginWithApple(data: SocialLoginData) {
  const uid = String(data.uid ?? '')
  let user = await User.findOne({ from: 'apple', from_id: uid }).exec()
  if (user) return user

  const info: Record<string, unknown> = {
    username: '佚名_' + Utils.getRandomString(6),
    from: 'apple',
    from_id: uid,
  }
  if (data.username && typeof data.username === 'string') {
    info.username = data.username
    if (data.username.length < 2) {
      info.username = data.username + '_' + Utils.getRandomString(6)
    }
  }
  if (data.email) info.email = data.email

  user = await User.create(info)
  return user
}

async function loginWithWeibo(data: SocialLoginData) {
  const userID = String(data.userID ?? '')
  let user = await User.findOne({ from: 'weibo', from_id: userID }).exec()
  if (user) return user

  const url =
    'https://api.weibo.com/2/users/show.json?' +
    Utils.createQueryString({
      uid: userID,
      access_token: String(data.accessToken ?? ''),
    })

  const json = await fetchJson<WeiboUser>(url)
  const userInfo: Record<string, unknown> = {
    username: json.name,
    avatar: json.avatar_hd || json.avatar_large,
    cover: json.cover_image_phone,
    sex: json.gender === 'f' ? '女' : '男',
    location: (json.location || '').split(' ').join(' - '),
    from: 'weibo',
    from_id: json.id,
  }

  const username = await uniqueUsername(json.name)
  userInfo.username = username
  user = await User.create(userInfo)

  return user
}

async function loginWithQQ(data: SocialLoginData) {
  const openid = String(data.openid ?? '')
  let user = await User.findOne({ from: 'qq', from_id: openid }).exec()
  if (user) return user

  const url =
    'https://graph.qq.com/user/get_user_info?' +
    Utils.createQueryString({
      access_token: String(data.access_token ?? ''),
      openid,
      oauth_consumer_key: config.social.qq.id,
    })

  const json = await fetchJson<QQUser>(url)
  const userInfo: Record<string, unknown> = {
    username: json.nickname,
    avatar: json.figureurl_qq,
    sex: json.gender,
    location: json.province + (json.city ? ' - ' + json.city : ''),
    birthday: json.year ? `${json.year}-01-01` : '',
    from: 'qq',
    from_id: openid,
  }

  const username = await uniqueUsername(json.nickname)
  userInfo.username = username
  user = await User.create(userInfo)

  return user
}

/** Append a random suffix until the desired username is free. */
async function uniqueUsername(username: string): Promise<string> {
  const original = username
  let candidate = username
  let has = await User.findOne({ username: candidate }).exec()

  while (has) {
    candidate = original + '_' + Utils.getRandomString(4)
    has = await User.findOne({ username: candidate }).exec()
  }

  return candidate
}
