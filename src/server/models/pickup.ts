import { Schema, type Model } from 'mongoose'
import { defineModel } from './define'

/* -------------------------------------------------------------------------- */
/*                                PickupMatch                                 */
/* -------------------------------------------------------------------------- */

export interface PickupQuestion {
  poetry: {
    id: string
    title: string
    author?: string
  }
  answer: string
}

export interface PickupMatch {
  index: number
  questions: PickupQuestion[]
  sand: string
  word_count: string
}

export type PickupMatchModel = Model<PickupMatch>

const pickupMatchSchema = new Schema(
  {
    index: { type: Number, index: true },
    questions: { type: [Schema.Types.Mixed] },
    sand: { type: String },
    word_count: { type: String },
  },
  { collection: 'pickup_matches' }
)

export const PickupMatch: PickupMatchModel = defineModel<PickupMatch, PickupMatchModel>(
  'PickupMatch',
  pickupMatchSchema
)

/* -------------------------------------------------------------------------- */
/*                               PickupRecord                                 */
/* -------------------------------------------------------------------------- */

export interface PickupRecordItem {
  index: number
  date: Date
}

export interface PickupRecord {
  uid: number
  records: PickupRecordItem[]
  index?: number
}

export type PickupRecordModel = Model<PickupRecord>

const pickupRecordSchema = new Schema(
  {
    uid: { type: Number, index: true },
    records: { type: [Schema.Types.Mixed], default: [] },
    // NOTE: the original schema accidentally declared `default` at the schema
    // root (not as a path option), so `index` intentionally has no default.
    index: { type: Number },
  },
  { collection: 'pickup_records' }
)

export const PickupRecord: PickupRecordModel = defineModel<PickupRecord, PickupRecordModel>(
  'PickupRecord',
  pickupRecordSchema
)
