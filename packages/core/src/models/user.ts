import crypto from 'node:crypto'
import { Schema, type HydratedDocument, type Model } from 'mongoose'
import validator from 'validator'
import { autoIncrementPlugin } from './auto-increment'
import { defineModel } from './define'

/* -------------------------------------------------------------------------- */
/*                                     User                                   */
/* -------------------------------------------------------------------------- */

export interface UserLite {
  id: number
  username: string
  avatar: string
  type: 'user'
}

export interface UserDefaultInfo {
  id: number
  username: string
  signature: string
  email?: string
  mobile?: number
  level: number
  role: number
  status: number
  avatar: string
  cover: string
  create_at: Date | null
  sex: string
  birthday: string
  location: string
  usernameUpdateAt: number
}

export interface User {
  id: number
  username: string
  signature: string
  email?: string
  mobile?: number
  avatar: string
  cover: string
  from?: string
  from_id?: string
  password_hashed: string
  salt: string
  /** Virtual, provided by `schema.virtual('password')`. */
  password?: string
  level: number
  role: number
  sex: string
  birthday: string
  location: string
  usernameUpdateAt: number
  status: number
  create_at: Date | null
  update_at: Date | null
  last_login_at: Date | null
}

export interface UserInstanceMethods {
  makeSalt(): string
  encrypt(password?: string): string
  authenticate(password?: string): boolean
  getDefaultInfo(): UserDefaultInfo
  toLite(): UserLite
  updateLoginLastTime(): void
}

export type UserDoc = HydratedDocument<User, UserInstanceMethods>
export type UserModel = Model<User, Record<string, never>, UserInstanceMethods>

const defaultInfoProperties: (keyof UserDefaultInfo)[] = [
  'id',
  'username',
  'signature',
  'email',
  'mobile',
  'level',
  'role',
  'status',
  'avatar',
  'cover',
  'create_at',
  'sex',
  'birthday',
  'location',
  'usernameUpdateAt',
]

const DEFAULT_AVATAR_URL =
  'https://poetry-1251334503.cos.ap-guangzhou.myqcloud.com/avatar/default.png'

export function normalizeAvatarUrl(value: unknown, fallback?: string): unknown {
  if (typeof value !== 'string') return value
  const trimmed = value.trim()
  if (!trimmed) return fallback ?? undefined
  return trimmed.replace(/^http:\/\//i, 'https://')
}

const userSchema = new Schema<User, UserModel, UserInstanceMethods>(
  {
    id: { type: Number, index: true },
    username: { type: String, unique: true, required: true },
    signature: { type: String, default: '这个人很懒，签名啥的都没有' },
    email: {
      type: String,
      validate: {
        validator: (v: string) => validator.isEmail(v),
        message: '邮箱格式不正确',
      },
    },
    mobile: { type: Number },
    avatar: {
      type: String,
      default: DEFAULT_AVATAR_URL,
      set: (value: unknown) => normalizeAvatarUrl(value, DEFAULT_AVATAR_URL),
    },
    cover: {
      type: String,
      default:
        'https://poetry-1251334503.cos.ap-guangzhou.myqcloud.com/cover/0ee0ff5b809c1d2197d802d7ee52972d.jpeg',
    },
    from: { type: String },
    from_id: { type: String },

    password_hashed: { type: String, default: '' },
    salt: { type: String, default: '' },

    level: { type: Number, default: 1 },
    role: { type: Number, default: 0 },

    sex: { type: String, default: '' },
    birthday: { type: String, default: '' },
    location: { type: String, default: '' },
    usernameUpdateAt: { type: Number, default: 0 },

    status: { type: Number, default: 0 },

    create_at: { type: Date, default: null },
    update_at: { type: Date, default: null },
    last_login_at: { type: Date, default: null },
  },
  { collection: 'users' }
)

userSchema
  .virtual('password')
  .set(function (this: UserDoc & { _password?: string }, password: string) {
    this._password = password
    this.salt = this.makeSalt()
    this.password_hashed = this.encrypt(password)
  })
  .get(function (this: UserDoc & { _password?: string }) {
    return this._password
  })

userSchema.path('username').validate(function (val: string) {
  const length = val.length
  return length >= 2 && length <= 16
}, '用户名长度需要 >=2 且 <=16')

userSchema.methods.makeSalt = function (): string {
  return Math.round(new Date().valueOf() * Math.random()) + ''
}

userSchema.methods.encrypt = function (password?: string): string {
  if (!password) return ''
  try {
    return crypto.createHmac('sha1', this.salt).update(password).digest('hex')
  } catch {
    return ''
  }
}

userSchema.methods.authenticate = function (password?: string): boolean {
  return this.encrypt(password) === this.password_hashed
}

userSchema.methods.getDefaultInfo = function (): UserDefaultInfo {
  const result: Record<string, unknown> = {}
  for (const name of defaultInfoProperties) {
    result[name] = this[name as keyof User]
  }
  return result as unknown as UserDefaultInfo
}

userSchema.methods.toLite = function (): UserLite {
  return {
    id: this.id,
    username: this.username,
    avatar: this.avatar,
    type: 'user',
  }
}

userSchema.methods.updateLoginLastTime = function (): void {
  this.last_login_at = new Date()
  void this.save()
}

userSchema.plugin(autoIncrementPlugin, { model: 'User', field: 'id', startAt: 1 })

export const User: UserModel =
  defineModel<User, UserModel>('User', userSchema)

/* -------------------------------------------------------------------------- */
/*                                  Publisher                                 */
/* -------------------------------------------------------------------------- */

export interface PublisherLite {
  id: number
  username: string
  avatar: string
  type: 'publisher'
}

export interface Publisher {
  id: number
  key: string
  from: string
  username: string
  avatar: string
  cover: string
}

export interface PublisherInstanceMethods {
  toLite(): PublisherLite
}

export type PublisherModel = Model<Publisher, Record<string, never>, PublisherInstanceMethods>

const publisherSchema = new Schema<Publisher, PublisherModel, PublisherInstanceMethods>(
  {
    id: { type: Number, index: true },
    key: { type: String },
    from: { type: String },
    username: { type: String },
    avatar: { type: String, set: (value: unknown) => normalizeAvatarUrl(value) },
    cover: { type: String },
  },
  { collection: 'publishers' }
)

publisherSchema.methods.toLite = function (): PublisherLite {
  return {
    id: this.id,
    username: this.username,
    avatar: this.avatar,
    type: 'publisher',
  }
}

// NOTE: the original model used the "User" counter key as well (copy/paste
// bug); keeping it preserves id sequences when the old database is reused.
publisherSchema.plugin(autoIncrementPlugin, { model: 'User', field: 'id', startAt: 1 })

export const Publisher: PublisherModel =
  defineModel<Publisher, PublisherModel>('Publisher', publisherSchema)

/* -------------------------------------------------------------------------- */
/*                                 UserFollow                                 */
/* -------------------------------------------------------------------------- */

export interface UserFollow {
  uid: number
  uids: number[]
  followers: number[]
  fids: number[]
}

export type UserFollowModel = Model<UserFollow>

const userFollowSchema = new Schema<UserFollow>(
  {
    uid: { type: Number, index: true },
    uids: { type: [Number], default: [] },
    followers: { type: [Number], default: [] },
    fids: { type: [Number], default: [] },
  },
  { collection: 'user_follow' }
)

export const UserFollow: UserFollowModel =
  defineModel<UserFollow, UserFollowModel>('UserFollow', userFollowSchema)

/* -------------------------------------------------------------------------- */
/*                              UserReadHistory                               */
/* -------------------------------------------------------------------------- */

export interface UserReadHistory {
  id: number
  uid: number
  cid: string
  type: string
  date: number
  duration: number
}

export type UserReadHistoryModel = Model<UserReadHistory>

const userReadHistorySchema = new Schema<UserReadHistory>(
  {
    id: { type: Number, index: true },
    uid: { type: Number },
    cid: { type: String },
    type: { type: String },
    date: { type: Number, default: 0 },
    duration: { type: Number, default: 0 },
  },
  { collection: 'user_read_history' }
)

userReadHistorySchema.plugin(autoIncrementPlugin, {
  model: 'UserReadHistory',
  field: 'id',
  startAt: 1,
})

export const UserReadHistory: UserReadHistoryModel =
  defineModel<UserReadHistory, UserReadHistoryModel>(
    'UserReadHistory',
    userReadHistorySchema
  )

/* -------------------------------------------------------------------------- */
/*                                 MobileCode                                 */
/* -------------------------------------------------------------------------- */

export interface MobileCode {
  mobile: number
  code: number
  time: number
  createAt: Date
}

export type MobileCodeModel = Model<MobileCode>

const mobileCodeSchema = new Schema<MobileCode>(
  {
    mobile: { type: Number, index: true },
    code: { type: Number },
    time: { type: Number },
    createAt: { type: Date, default: Date.now },
  },
  { collection: 'mobile_code' }
)

export const MobileCode: MobileCodeModel =
  defineModel<MobileCode, MobileCodeModel>('MobileCode', mobileCodeSchema)
