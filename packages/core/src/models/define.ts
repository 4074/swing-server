import mongoose, { type Schema, type Model } from 'mongoose'

const INTERNAL_PATHS = new Set(['_id', '__v'])

function getDeclaredPaths(schema: Schema): string[] {
  return Object.keys(schema.paths)
    .filter((key) => !INTERNAL_PATHS.has(key))
    .sort()
}

function hasSchemaPathsChanged(existing: Schema, next: Schema): boolean {
  const existingKeys = getDeclaredPaths(existing)
  const nextKeys = getDeclaredPaths(next)
  if (existingKeys.length !== nextKeys.length) return true
  return existingKeys.some((key, index) => key !== nextKeys[index])
}

/**
 * Register (or reuse) a Mongoose model.
 *
 * Prevents `OverwriteModelError` when modules are reloaded in tests or watch mode.
 * In development (`NODE_ENV === 'development'`) or whenever declared schema paths
 * change, the compiled model is refreshed so updated fields, plugins, and hooks
 * take effect immediately across HMR reloads.
 */
export function defineModel<T, M extends Model<T>>(name: string, schema: Schema): M {
  const existing = mongoose.models[name] as M | undefined
  if (existing) {
    const shouldRefresh =
      (process.env.NODE_ENV === 'development' && existing.schema !== schema) ||
      hasSchemaPathsChanged(existing.schema, schema)
    if (!shouldRefresh) {
      return existing
    }
    mongoose.deleteModel(name)
  }
  return mongoose.model(name, schema) as unknown as M
}
