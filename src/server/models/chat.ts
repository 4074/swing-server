import { Schema, type Model } from 'mongoose'
import { autoIncrementPlugin } from './auto-increment'
import { defineModel } from './define'

/* -------------------------------------------------------------------------- */
/*                                    Chat                                    */
/* -------------------------------------------------------------------------- */

export interface Chat {
  id: number
  uid: number
  partner: number
  content: string
  date: number
  userUnread: number[]
  partnerUnread: number[]
  createAt: Date
  updateAt: Date
}

export type ChatModel = Model<Chat>

const chatSchema = new Schema<Chat>(
  {
    id: { type: Number, index: true },
    uid: { type: Number, index: true },
    partner: { type: Number },
    content: { type: String },
    date: { type: Number },
    userUnread: { type: [Number], default: [] },
    partnerUnread: { type: [Number], default: [] },
    createAt: { type: Date },
    updateAt: { type: Date },
  },
  { collection: 'chat' }
)

chatSchema.plugin(autoIncrementPlugin, { model: 'Chat', field: 'id', startAt: 1 })

export const Chat: ChatModel = defineModel<Chat, ChatModel>('Chat', chatSchema)

/* -------------------------------------------------------------------------- */
/*                                 ChatMessage                                */
/* -------------------------------------------------------------------------- */

export interface ChatMessage {
  id: number
  cid: number
  sender: number
  receiver: number
  content: string
  date: number
  isRead: boolean
  createAt: Date
  updateAt: Date
}

export type ChatMessageModel = Model<ChatMessage>

const chatMessageSchema = new Schema<ChatMessage>(
  {
    id: { type: Number, index: true },
    cid: { type: Number, index: true },
    sender: { type: Number },
    receiver: { type: Number },
    content: { type: String },
    date: { type: Number },
    isRead: { type: Boolean, default: false },
    createAt: { type: Date },
    updateAt: { type: Date },
  },
  { collection: 'chat_message' }
)

chatMessageSchema.plugin(autoIncrementPlugin, {
  model: 'ChatMessage',
  field: 'id',
  startAt: 1,
})

export const ChatMessage: ChatMessageModel = defineModel<ChatMessage, ChatMessageModel>(
  'ChatMessage',
  chatMessageSchema
)
