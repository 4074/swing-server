import { Schema, type Model } from 'mongoose'
import { defineModel } from './define'

export interface Log {
  url: string
  level: string
  name: string
  data: Record<string, unknown>
  time: Date
  duration: number
}

export type LogModel = Model<Log>

const logSchema = new Schema<Log>(
  {
    url: { type: String, default: '' },
    level: { type: String, default: 'info' },
    name: { type: String },
    data: { type: Object },
    time: { type: Date },
    duration: { type: Number, default: 0 },
  },
  { collection: 'log' }
)

export const Log: LogModel = defineModel<Log, LogModel>('Log', logSchema)
