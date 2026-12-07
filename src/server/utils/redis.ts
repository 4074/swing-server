import type { Redis } from 'ioredis'
import { config } from '../config'

let clientPromise: Promise<Redis | null> | null = null

async function getClient(): Promise<Redis | null> {
  if (!config.redis.enabled) return null

  if (!clientPromise) {
    clientPromise = import('ioredis')
      .then(({ default: RedisClient }) => {
        const client = new RedisClient(config.redis.url, {
          maxRetriesPerRequest: 2,
          lazyConnect: false,
        })
        client.on('error', (error: Error) => {
          console.error('[redis]', error.message)
        })
        return client
      })
      .catch((error: unknown) => {
        console.error('[redis] unable to create client:', error)
        return null
      })
  }

  return clientPromise
}

/**
 * Optional response cache. Redis was disabled in the original project too
 * (`config.redis.enabled = false`); when disabled these helpers are no-ops.
 */
export async function getCache<T = unknown>(key: string): Promise<T | undefined> {
  const client = await getClient()
  if (!client) return undefined

  try {
    const raw = await client.get(key)
    if (!raw) return undefined

    const parsed = JSON.parse(raw) as { data?: T }
    if (parsed && parsed.data !== undefined) {
      return parsed.data
    }
    console.error('Redis cache data format error')
    return undefined
  } catch (error) {
    console.error('[redis] getCache error:', error)
    return undefined
  }
}

export async function setCache(
  key: string,
  value: unknown,
  method: 'EX' | 'PX' = 'EX',
  params: number = config.redis.expire
): Promise<void> {
  const client = await getClient()
  if (!client) return

  try {
    if (method === 'EX') {
      await client.set(key, JSON.stringify({ data: value }), 'EX', params)
    } else {
      await client.set(key, JSON.stringify({ data: value }), 'PX', params)
    }
  } catch (error) {
    console.error('[redis] setCache error:', error)
  }
}

export default getClient
