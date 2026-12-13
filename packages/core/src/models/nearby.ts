import { Schema, type Model } from 'mongoose'
import { autoIncrementPlugin } from './auto-increment'
import { defineModel } from './define'

/* -------------------------------------------------------------------------- */
/*                                 NearbyUser                                 */
/* -------------------------------------------------------------------------- */

export interface NearbyUser {
  uid: number
  token: string
  createAt: Date
  updateAt: Date
}

export type NearbyUserModel = Model<NearbyUser>

const nearbyUserSchema = new Schema<NearbyUser>(
  {
    uid: { type: Number, index: true },
    token: { type: String },
    createAt: { type: Date },
    updateAt: { type: Date },
  },
  { collection: 'nearby_user' }
)

export const NearbyUser: NearbyUserModel = defineModel<NearbyUser, NearbyUserModel>(
  'NearbyUser',
  nearbyUserSchema
)

/* -------------------------------------------------------------------------- */
/*                                NearbyPoetry                                */
/* -------------------------------------------------------------------------- */

export interface NearbyPoetry {
  id: number
  uid: number
  /** 1 早上, 2 傍晚 */
  type: number
  day: string
  content: Record<string, unknown>
  createAt: Date
}

export type NearbyPoetryModel = Model<NearbyPoetry>

const nearbyPoetrySchema = new Schema<NearbyPoetry>(
  {
    id: { type: Number, index: true },
    uid: { type: Number, index: true },
    type: { type: Number },
    day: { type: String },
    content: { type: Object },
    createAt: { type: Date },
  },
  { collection: 'nearby_poetry' }
)

nearbyPoetrySchema.plugin(autoIncrementPlugin, {
  model: 'NearbyPoetry',
  field: 'id',
  startAt: 1,
})

export const NearbyPoetry: NearbyPoetryModel = defineModel<NearbyPoetry, NearbyPoetryModel>(
  'NearbyPoetry',
  nearbyPoetrySchema
)
