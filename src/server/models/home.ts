import { Schema, type Model } from 'mongoose'
import { autoIncrementPlugin } from './auto-increment'
import { defineModel } from './define'

/* -------------------------------------------------------------------------- */
/*                                  HomeCard                                  */
/* -------------------------------------------------------------------------- */

/** Cards are polymorphic (`kr`, `readRank`, `hotPost`, ...) — keep them loose. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type HomeCardData = Record<string, any>

export interface HomeCard {
  id: number
  type: string
  data: HomeCardData
  status: number
  createAt: Date
  updateAt: Date
}

export type HomeCardModel = Model<HomeCard>

const homeCardSchema = new Schema<HomeCard>(
  {
    id: { type: Number, index: true },
    type: { type: String },
    data: { type: Object },
    status: { type: Number, default: 1 },
    createAt: { type: Date, default: Date.now },
    updateAt: { type: Date, default: Date.now },
  },
  { collection: 'home_card' }
)

homeCardSchema.plugin(autoIncrementPlugin, { model: 'HomeCard', field: 'id', startAt: 1 })

export const HomeCard: HomeCardModel = defineModel<HomeCard, HomeCardModel>(
  'HomeCard',
  homeCardSchema
)

/* -------------------------------------------------------------------------- */
/*                                  HomeKrPre                                 */
/* -------------------------------------------------------------------------- */

export interface HomeKrPre {
  id: number
  mode: string
  title: string
  author: string
  content: string[]
  dateid: number
  status: number
  createAt: Date
  updateAt: Date
}

export type HomeKrPreModel = Model<HomeKrPre>

const homeKrPreSchema = new Schema<HomeKrPre>(
  {
    id: { type: Number, index: true },
    mode: { type: String },
    title: { type: String },
    author: { type: String },
    content: { type: [String] },
    dateid: { type: Number },
    status: { type: Number, default: 1 },
    createAt: { type: Date, default: Date.now },
    updateAt: { type: Date, default: Date.now },
  },
  { collection: 'home_kr_pre' }
)

homeKrPreSchema.plugin(autoIncrementPlugin, { model: 'HomeKrPre', field: 'id', startAt: 1 })

export const HomeKrPre: HomeKrPreModel = defineModel<HomeKrPre, HomeKrPreModel>(
  'HomeKrPre',
  homeKrPreSchema
)
