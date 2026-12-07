import type { HydratedDocument, QueryFilter } from 'mongoose'
import {
  Chat,
  ChatMessage,
  User,
  type Chat as ChatData,
  type ChatMessage as ChatMessageData,
  type UserLite,
} from '@/server/models'

export type ChatDoc = HydratedDocument<ChatData>
export type ChatMessageDoc = HydratedDocument<ChatMessageData>

/** Chat message with the numeric sender/receiver replaced by lite user objects. */
export interface ChatMessageOutput extends Omit<ChatMessageData, 'sender' | 'receiver'> {
  sender: UserLite
  receiver: UserLite
}

/** Chat with its partner replaced by a lite user object and its message window. */
export interface ChatOutput extends Omit<ChatData, 'partner'> {
  partner: UserLite
  messages: ChatMessageOutput[]
}

async function appendMessage(source: ChatDoc, user: UserLite): Promise<ChatOutput> {
  const raw = source.toObject()
  const partnerId = raw.uid === user.id ? raw.partner : raw.uid
  const chat = raw as unknown as ChatOutput

  const partnerDoc = await User.findOne({ id: partnerId }).exec()
  if (!partnerDoc) throw new Error('partner not found')
  const partner = partnerDoc.toLite()
  chat.partner = partner

  // 取出全部未读，或者40条
  const unread = chat.userUnread.concat(chat.partnerUnread).sort((a, b) => (a < b ? -1 : 1))
  let messages: ChatMessageDoc[]
  if (unread.length) {
    messages = await ChatMessage.find({ cid: chat.id, id: { $gte: unread[0] } })
      .sort({ date: -1 })
      .exec()
    if (messages.length < 40) {
      messages = await ChatMessage.find({ cid: chat.id }).sort({ date: -1 }).limit(40).exec()
    }
  } else {
    messages = await ChatMessage.find({ cid: chat.id }).sort({ date: -1 }).limit(40).exec()
  }

  chat.messages = messages
    .map((m) => {
      const item = m.toObject() as unknown as ChatMessageOutput
      item.sender = m.sender === user.id ? user : partner
      item.receiver = m.receiver === user.id ? user : partner
      return item
    })
    .reverse()

  return chat
}

export async function findChats(uid: number): Promise<ChatOutput[]> {
  const chats = await Chat.find({ $or: [{ uid }, { partner: uid }] })
    .sort({ date: -1 })
    .exec()
  const userDoc = await User.findOne({ id: uid }).exec()
  if (!userDoc) throw new Error('user not found')
  const user = userDoc.toLite()

  const result: ChatOutput[] = []
  for (const item of chats) {
    const chat = await appendMessage(item, user)
    result.push(chat)
  }
  return result
}

export async function findChat(
  uid: number,
  partner: number
): Promise<ChatOutput | null> {
  const chat = await Chat.findOne({
    $or: [
      { uid, partner },
      { uid: partner, partner: uid },
    ],
  }).exec()
  if (!chat) return null

  const userDoc = await User.findOne({ id: uid }).exec()
  if (!userDoc) throw new Error('user not found')
  const user = userDoc.toLite()
  return appendMessage(chat, user)
}

export async function createMessage(
  sender: number,
  receiver: number,
  content: string,
  date: number
): Promise<ChatMessageOutput> {
  let chat = await Chat.findOne({
    $or: [
      { uid: sender, partner: receiver },
      { partner: sender, uid: receiver },
    ],
  }).exec()
  const now = new Date()

  if (!chat) {
    chat = new Chat()
    chat.uid = sender
    chat.partner = receiver
    chat.createAt = now
  }

  chat.content = content
  chat.date = date
  chat.updateAt = now

  await chat.save()

  const message = new ChatMessage()
  message.cid = chat.id
  message.sender = sender
  message.receiver = receiver
  message.content = content
  message.date = date
  message.createAt = now
  message.updateAt = message.createAt

  const savedMessage = await message.save()
  if (savedMessage.sender === chat.uid) {
    chat.partnerUnread.push(savedMessage.id)
  } else {
    chat.userUnread.push(savedMessage.id)
  }

  await chat.save()

  const senderDoc = await User.findOne({ id: savedMessage.sender }).exec()
  const receiverDoc = await User.findOne({ id: savedMessage.receiver }).exec()
  if (!senderDoc || !receiverDoc) throw new Error('user not found')

  const result = savedMessage.toObject() as unknown as ChatMessageOutput
  result.sender = senderDoc.toLite()
  result.receiver = receiverDoc.toLite()

  return result
}

export async function readMessage(cid: number, ids: number[]): Promise<boolean> {
  const now = new Date()
  const chat = await Chat.findOne({ id: cid }).exec()
  if (!chat) return false

  chat.userUnread = chat.userUnread.filter((item) => ids.indexOf(item) < 0)
  chat.partnerUnread = chat.partnerUnread.filter((item) => ids.indexOf(item) < 0)
  chat.updateAt = now
  await chat.save()

  const messages = await ChatMessage.find({
    id: { $in: ids },
    isRead: false,
  } as QueryFilter<ChatMessageData>).exec()
  for (const item of messages) {
    item.isRead = true
    item.updateAt = now
    await item.save()
  }

  return true
}

export async function getUnreadMessageCount(uid: number): Promise<number> {
  const chats = await Chat.find({ $or: [{ uid }, { partner: uid }] }).exec()
  let count = 0
  for (const item of chats) {
    if (item.uid === uid) {
      count += item.userUnread.length
    } else {
      count += item.partnerUnread.length
    }
  }
  return count
}
