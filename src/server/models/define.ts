import mongoose, { type Schema, type Model } from 'mongoose'

/**
 * Register (or reuse) a Mongoose model.
 *
 * Prevents `OverwriteModelError` when modules are reloaded in tests or watch mode.
 */
export function defineModel<T, M extends Model<T>>(name: string, schema: Schema): M {
  return (mongoose.models[name] as M | undefined) ?? (mongoose.model(name, schema) as unknown as M)
}
