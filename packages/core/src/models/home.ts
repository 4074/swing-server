import { Schema, type Model } from 'mongoose'
import { defineModel } from './define'

/* -------------------------------------------------------------------------- */
/*                                  HomeCard                                  */
/* -------------------------------------------------------------------------- */

/** Cards are polymorphic (`kr`, `readRank`, `hotPost`, ...) — keep them loose. */

export type HomeCardData = Record<string, any>

export interface HomeCard {
  type: string
  data: HomeCardData
  status: number
  publishAt: Date
  createAt: Date
  updateAt: Date
}

export type HomeCardModel = Model<HomeCard>

const homeCardSchema = new Schema<HomeCard>(
  {
    type: { type: String, required: true },
    data: { type: Object },
    status: { type: Number, default: 1 },
    publishAt: { type: Date, default: Date.now, index: true },
    createAt: { type: Date, default: Date.now },
    updateAt: { type: Date, default: Date.now },
  },
  { collection: 'home_card' }
)

homeCardSchema.index({ status: 1, publishAt: -1, _id: -1 })
homeCardSchema.index({ type: 1, 'data.dateid': 1, 'data.mode': 1 })

export const HomeCard: HomeCardModel = defineModel<HomeCard, HomeCardModel>(
  'HomeCard',
  homeCardSchema
)
