import { Schema, type Model } from 'mongoose'
import { defineModel } from './define'

/**
 * Auto-increment `id` fields compatible with `mongoose-auto-increment` used
 * by the original `yard-server` project.
 *
 * The original plugin stores sequences in the `identitycounters` collection
 * using `{ model: <ModelName>, field: <fieldName>, count: <lastIssuedId> }`.
 * Reading and incrementing the same collection keeps new IDs strictly
 * monotonic with existing data (e.g. `HomeCard` continuing after 9264 instead
 * of resetting to 1).
 */

export interface IdentityCounterDoc {
  model: string
  field: string
  count: number
}

const identityCounterSchema = new Schema<IdentityCounterDoc>(
  {
    model: { type: String, required: true },
    field: { type: String, required: true },
    count: { type: Number, default: 0 },
  },
  { collection: 'identitycounters' }
)

identityCounterSchema.index({ model: 1, field: 1 }, { unique: true })

export const IdentityCounter: Model<IdentityCounterDoc> = defineModel<
  IdentityCounterDoc,
  Model<IdentityCounterDoc>
>('IdentityCounter', identityCounterSchema)

/** Legacy alias kept for backwards compatibility. */
export const Counter = IdentityCounter

export interface AutoIncrementOptions {
  /** Counter model name. Kept identical to the legacy `mongoose-auto-increment` keys. */
  model: string
  field?: string
  startAt?: number
  incrementBy?: number
}

export async function getNextSequence(
  counterModel: string,
  field = 'id',
  startAt = 1,
  incrementBy = 1
): Promise<number> {
  const existing = await IdentityCounter.findOneAndUpdate(
    { model: counterModel, field },
    { $inc: { count: incrementBy } },
    { returnDocument: 'after' }
  )

  if (existing) return existing.count

  // First document for this counter: initialise to `startAt - incrementBy`
  // so that the first issued id equals `startAt`.
  try {
    await IdentityCounter.create({
      model: counterModel,
      field,
      count: startAt - incrementBy,
    })
  } catch {
    // Another request created the counter first; fall through to increment.
  }

  const created = await IdentityCounter.findOneAndUpdate(
    { model: counterModel, field },
    { $inc: { count: incrementBy } },
    { returnDocument: 'after' }
  )

  if (!created) {
    throw new Error(`Unable to initialise auto-increment counter "${counterModel}.${field}"`)
  }
  return created.count
}

type NextSequenceFn = typeof getNextSequence

declare global {
  var __swingGetNextSequence: NextSequenceFn | undefined
}

globalThis.__swingGetNextSequence = getNextSequence

/**
 * Mongoose plugin: assigns the next counter value to `options.field` whenever
 * a new document is saved without an explicit value.
 */
export function autoIncrementPlugin(
  schema: Schema,
  options: AutoIncrementOptions
): void {
  const field = options.field ?? 'id'
  const startAt = options.startAt ?? 1
  const incrementBy = options.incrementBy ?? 1

  schema.pre('validate', async function assignAutoIncrementId() {
    const current = this.get(field) as number | undefined | null
    if (current !== undefined && current !== null) return

    const fn = globalThis.__swingGetNextSequence ?? getNextSequence
    const next = await fn(options.model, field, startAt, incrementBy)
    this.set(field, next)
  })
}
