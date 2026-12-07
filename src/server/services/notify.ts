import moment from 'moment'
import {
  Notify,
  NotifySubscription,
  Post,
  User,
  UserFollow,
  UserNotify,
} from '@/server/models'

/** Sender information embedded in a notification group (`User#toLite()`). */
export interface NotifySender {
  id: number
  username: string
  avatar: string
  type: 'user'
}

/** One aggregated row returned by `findUserNotify`. */
export interface UserNotifyGroup {
  id: number
  uid: number
  notify: number
  isRead: boolean
  createAt: Date
  updateAt: Date
  ids: number[]
  type: number
  senders: NotifySender[]
  target: unknown
  targetType: string
  action: string
  date: number
  __uids: Record<number, boolean>
}

/**
 * Port of the original `src/services/NotifyService.js`.
 *
 * Notification delivery works in two steps, exactly like the original:
 *  - producers call `createNotify` (one row per event) and subscriptions are
 *    registered with `createNotifySubscription` / `createFollowNotifySubscription`;
 *  - readers call `findUserNotify`, which first materialises the user's pending
 *    notifications (`writeUserNotify`) and then groups them by
 *    `[type, target, targetType, action, date]`.
 */
export async function createNotify(
  uid: number,
  type: number,
  target: number,
  targetType: string,
  action: string
) {
  const notify = new Notify()
  const date = new Date()
  notify.uid = uid
  notify.type = type
  notify.target = target
  notify.targetType = targetType
  notify.action = action
  notify.createAt = date
  notify.updateAt = date
  notify.date = date.getTime()

  return notify.save()
}

export async function createNotifySubscription(
  uid: number,
  target: number,
  targetType: string,
  action: string
) {
  const subs = new NotifySubscription()
  const date = new Date()
  subs.uid = uid
  subs.target = target
  subs.targetType = targetType
  subs.action = action
  subs.createAt = date
  subs.updateAt = date

  return subs.save()
}

export async function createFollowNotifySubscription(uid: number) {
  const target = uid
  const targetType = 'user'
  const action = 'follow'
  let subs = await NotifySubscription.findOne({ uid, target, targetType, action }).exec()

  if (!subs) {
    subs = new NotifySubscription()
    const date = new Date()
    subs.uid = uid
    subs.target = target
    subs.targetType = targetType
    subs.action = action
    subs.createAt = date
    subs.updateAt = date
    return subs.save()
  }

  return subs
}

/**
 * Materialise every notification matching the user's subscriptions into
 * `UserNotify` rows, then advance each subscription's `lastdate` cursor.
 */
async function writeUserNotify(uid: number): Promise<void> {
  const date = new Date().getTime()
  const subs = await NotifySubscription.find({ uid }).exec()
  for (const sub of subs) {
    const notify = await Notify.find({
      uid: { $ne: uid },
      target: sub.target,
      targetType: sub.targetType,
      action: sub.action,
      date: { $gt: sub.lastdate },
    }).exec()

    for (const n of notify) {
      const un = new UserNotify()
      un.uid = uid
      un.notify = n.id
      un.createAt = new Date(date)
      un.updateAt = un.createAt
      await un.save()
    }

    sub.lastdate = date
    await sub.save()
  }
}

export async function findUserNotify(
  uid: number,
  isUnreadCount?: false
): Promise<UserNotifyGroup[]>
export async function findUserNotify(uid: number, isUnreadCount: true): Promise<number>
export async function findUserNotify(
  uid: number,
  isUnreadCount = false
): Promise<number | UserNotifyGroup[]> {
  await writeUserNotify(uid)
  const result: UserNotifyGroup[] = []
  const uns = await UserNotify.find({ uid }).sort({ date: -1 }).exec()

  const groups: Record<string, UserNotifyGroup> = {}
  for (const un of uns) {
    const raw = un.toObject()
    const notifyDoc = await Notify.findOne({ id: raw.notify }).exec()
    if (!notifyDoc) continue
    const notify = notifyDoc.toObject()
    const senderDoc = await User.findOne({ id: notify.uid }).exec()
    if (!senderDoc) continue
    const sender = senderDoc.toLite()

    const item: UserNotifyGroup = {
      ...raw,
      ids: [raw.id],
      type: notify.type,
      senders: [sender],
      target: notify.target,
      targetType: notify.targetType,
      action: notify.action,
      date: notify.date,
      __uids: { [sender.id]: true },
    }

    const dateStr = moment(item.date).format('YYYY-MM-DD')
    const key = [item.type, item.target, item.targetType, item.action, dateStr].join(',')
    const group = groups[key]
    if (!group) {
      groups[key] = item
    } else {
      // 去除重复的
      group.ids.push(item.id)
      if (!group.__uids[sender.id]) {
        group.__uids[sender.id] = true
        group.senders.push(sender)
      }
    }
  }

  const list = Object.values(groups)

  if (isUnreadCount) {
    let count = 0
    for (const g of list) {
      if (!g.isRead) {
        count += 1
      }
    }
    return count
  }

  list.sort((a, b) => (a.date > b.date ? -1 : 1))
  for (const item of list) {
    if (item.targetType === 'post') {
      const post = await Post.findOne({ id: item.target as number }).exec()
      if (post) {
        item.target = post.toObject()
      }
    } else if (item.targetType === 'user') {
      if (item.action === 'follow') {
        const user = await User.findOne({ id: item.senders[0].id }).exec()
        const userFollow = await UserFollow.findOne({ uid: item.uid }).exec()
        if (user) {
          item.target = {
            user: {
              id: user.id,
              username: user.username,
              avatar: user.avatar,
            },
            signature: user.signature,
            followed: userFollow ? userFollow.uids.indexOf(user.id) >= 0 : false,
          }
        }
      }
    }
    result.push(item)
  }

  return result
}

export async function readUserNotify(uid: number, ids: number[]) {
  const result = await UserNotify.updateMany(
    { uid, id: { $in: ids } },
    { $set: { isRead: true, updateAt: new Date() } }
  ).exec()

  // Keep the legacy `{ n, nModified, ok }` write-result shape returned by the
  // original Mongoose version (the handler serialises it as-is).
  return {
    n: result.matchedCount,
    nModified: result.modifiedCount,
    ok: result.acknowledged ? 1 : 0,
  }
}
