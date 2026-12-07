import { Schema, type Model } from 'mongoose'
import { autoIncrementPlugin } from './auto-increment'
import { defineModel } from './define'

/* -------------------------------------------------------------------------- */
/*                                   Notify                                   */
/* -------------------------------------------------------------------------- */

export interface Notify {
  id: number
  uid: number
  /** 1 系统公告, 2 通知, 3 聊天 */
  type: number
  target: number
  targetType: string
  action: string
  date: number
  createAt: Date
  updateAt: Date
}

export type NotifyModel = Model<Notify>

const notifySchema = new Schema<Notify>(
  {
    id: { type: Number, index: true },
    uid: { type: Number, index: true },
    type: { type: Number },
    target: { type: Number },
    targetType: { type: String },
    action: { type: String },
    date: { type: Number },
    createAt: { type: Date },
    updateAt: { type: Date },
  },
  { collection: 'notify' }
)

notifySchema.plugin(autoIncrementPlugin, { model: 'Notify', field: 'id', startAt: 1 })

export const Notify: NotifyModel = defineModel<Notify, NotifyModel>('Notify', notifySchema)

/* -------------------------------------------------------------------------- */
/*                                 UserNotify                                 */
/* -------------------------------------------------------------------------- */

export interface UserNotify {
  id: number
  uid: number
  notify: number
  isRead: boolean
  createAt: Date
  updateAt: Date
}

export type UserNotifyModel = Model<UserNotify>

const userNotifySchema = new Schema<UserNotify>(
  {
    id: { type: Number, index: true },
    uid: { type: Number },
    notify: { type: Number },
    isRead: { type: Boolean, default: false },
    createAt: { type: Date },
    updateAt: { type: Date },
  },
  { collection: 'user_notify' }
)

userNotifySchema.plugin(autoIncrementPlugin, {
  model: 'UserNotify',
  field: 'id',
  startAt: 1,
})

export const UserNotify: UserNotifyModel = defineModel<UserNotify, UserNotifyModel>(
  'UserNotify',
  userNotifySchema
)

/* -------------------------------------------------------------------------- */
/*                             NotifySubscription                             */
/* -------------------------------------------------------------------------- */

export interface NotifySubscription {
  id: number
  uid: number
  target: number
  targetType: string
  action: string
  lastdate: number
  createAt: Date
  updateAt: Date
}

export type NotifySubscriptionModel = Model<NotifySubscription>

const notifySubscriptionSchema = new Schema<NotifySubscription>(
  {
    id: { type: Number, index: true },
    uid: { type: Number, index: true },
    target: { type: Number },
    targetType: { type: String },
    action: { type: String },
    lastdate: { type: Number, default: 0 },
    createAt: { type: Date },
    updateAt: { type: Date },
  },
  { collection: 'notify_subscription' }
)

notifySubscriptionSchema.plugin(autoIncrementPlugin, {
  model: 'NotifySubscription',
  field: 'id',
  startAt: 1,
})

export const NotifySubscription: NotifySubscriptionModel = defineModel<
  NotifySubscription,
  NotifySubscriptionModel
>('NotifySubscription', notifySubscriptionSchema)
