import { Schema, type Model } from 'mongoose'
import { defineModel } from './define'

/* -------------------------------------------------------------------------- */
/*                               CrawlerStatus                                */
/* -------------------------------------------------------------------------- */

export interface CrawlerStatus {
  key: string
  from: string
}

export type CrawlerStatusModel = Model<CrawlerStatus>

const crawlerStatusSchema = new Schema<CrawlerStatus>(
  {
    key: { type: String, index: true },
    from: { type: String },
  },
  { collection: 'crawler_status' }
)

export const CrawlerStatus: CrawlerStatusModel = defineModel<
  CrawlerStatus,
  CrawlerStatusModel
>('CrawlerStatus', crawlerStatusSchema)

/* -------------------------------------------------------------------------- */
/*                               CrawlerTarget                                */
/* -------------------------------------------------------------------------- */

export interface CrawlerTarget {
  key: string
  from: string
  status: number
}

export type CrawlerTargetModel = Model<CrawlerTarget>

const crawlerTargetSchema = new Schema<CrawlerTarget>(
  {
    key: { type: String, index: true },
    from: { type: String },
    status: { type: Number, default: 1 },
  },
  { collection: 'crawler_target' }
)

export const CrawlerTarget: CrawlerTargetModel = defineModel<
  CrawlerTarget,
  CrawlerTargetModel
>('CrawlerTarget', crawlerTargetSchema)
