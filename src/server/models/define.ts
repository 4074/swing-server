import mongoose, { type Schema, type Model } from 'mongoose'

/**
 * Register (or reuse) a Mongoose model.
 *
 * Next.js reloads server modules during development; without this guard
 * `mongoose.model()` would throw `OverwriteModelError` on every hot reload.
 */
export function defineModel<T, M extends Model<T>>(name: string, schema: Schema): M {
  return (mongoose.models[name] as M | undefined) ?? (mongoose.model(name, schema) as unknown as M)
}
