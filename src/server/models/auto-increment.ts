import mongoose, { Schema, type Model } from 'mongoose'
import { defineModel } from './define'

/**
 * Auto-increment `id` fields for models that used
 * `mongoose-auto-increment` in the original project.
 *
 * The counter documents live in the same `counters` collection with the same
 * `{ _id: <counterKey>, seq: <number> }` shape as the legacy plugin, so an
 * existing database keeps producing non-colliding ids.
 */

const counterSchema = new Schema<{ _id: string; seq: number }>(
  {
    _id: { type: String, required: true },
    seq: { type: Number, default: 0 },
  },
  { collection: 'counters', versionKey: false }
)

export const Counter: Model<{ _id: string; seq: number }> =
  defineModel<{ _id: string; seq: number }, Model<{ _id: string; seq: number }>>(
    'counter',
    counterSchema
  )

export interface AutoIncrementOptions {
  /** Counter key. Kept identical to the legacy plugin keys for compatibility. */
  model: string
  field?: string
  startAt?: number
  incrementBy?: number
}

async function getNextSequence(
  counterKey: string,
  startAt: number,
  incrementBy: number
): Promise<number> {
  const existing = await Counter.findByIdAndUpdate(
    counterKey,
    { $inc: { seq: incrementBy } },
    { returnDocument: 'after' }
  )

  if (existing) return existing.seq

  // First document for this counter: create it with `startAt - incrementBy`
  // so that the first issued id equals `startAt`.
  try {
    await Counter.create({ _id: counterKey, seq: startAt - incrementBy })
  } catch {
    // Another request created the counter first; fall through to increment.
  }

  const created = await Counter.findByIdAndUpdate(
    counterKey,
    { $inc: { seq: incrementBy } },
    { returnDocument: 'after' }
  )

  if (!created) {
    throw new Error(`Unable to initialise auto-increment counter "${counterKey}"`)
  }
  return created.seq
}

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

    const next = await getNextSequence(options.model, startAt, incrementBy)
    this.set(field, next)
  })
}
