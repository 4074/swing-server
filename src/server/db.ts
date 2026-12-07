import mongoose from 'mongoose'
import { config } from './config'

type MongooseCache = {
  conn: typeof mongoose | null
  promise: Promise<typeof mongoose> | null
}

declare global {
  // eslint-disable-next-line no-var
  var __yardMongoose: MongooseCache | undefined
}

const cache: MongooseCache = (globalThis.__yardMongoose ??= {
  conn: null,
  promise: null,
})

let listenersAttached = false

function attachListeners(): void {
  if (listenersAttached) return
  listenersAttached = true

  mongoose.connection.on('connected', () => {
    config.database.connected = true
    console.info('[db] mongodb connected:', config.database.uri.replace(/\/\/[^@]*@/, '//***@'))
  })
  mongoose.connection.on('error', (error) => {
    console.error('[db] mongodb connection error:', error)
  })
  mongoose.connection.on('disconnected', () => {
    console.warn('[db] mongodb disconnected')
  })
}

/**
 * Connect to MongoDB once per process (cached across Next.js dev hot reloads
 * through a `globalThis` singleton).
 */
export async function connectDB(): Promise<typeof mongoose> {
  if (cache.conn) return cache.conn

  if (!cache.promise) {
    attachListeners()
    mongoose.set('strictQuery', true)
    cache.promise = mongoose
      .connect(config.database.uri, {
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 8000,
        autoIndex: true,
      })
      .then((instance) => {
        return instance
      })
  }

  try {
    cache.conn = await cache.promise
  } catch (error) {
    cache.promise = null
    throw error
  }

  return cache.conn
}

/** Close the connection (used by one-off scripts). */
export async function disconnectDB(): Promise<void> {
  cache.conn = null
  cache.promise = null
  await mongoose.disconnect()
}

export { mongoose }
