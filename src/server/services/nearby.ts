import { NearbyUser } from '@/server/models'

/** The original `request-promise` calls had no explicit timeout; 10s here. */
const REQUEST_TIMEOUT = 10 * 1000

/**
 * Port of `NearbyService.get` (the result was never used by the original
 * controller — it only fetched the daily poem and logged it).
 */
export async function get(uid: number, day?: string, type?: string, ip?: string) {
  let user = await NearbyUser.findOne({ uid })
  if (!user) {
    user = new NearbyUser()
    user.uid = uid
    user.createAt = new Date()
    user.updateAt = user.createAt
  }
  if (!user.token) {
    const token = await getToken()
    // `getToken` may return undefined, exactly like the original (which then
    // saved `undefined` and sent an empty token).
    user.token = token as string
    await user.save()
  }

  const headers: Record<string, string> = { 'X-User-Token': user.token }
  if (ip) headers['X-Custom-IP'] = ip

  const response = await fetch('https://v2.jinrishici.com/one.json', {
    headers,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT),
  })
  if (!response.ok) {
    throw new Error(`jinrishici request failed: ${response.status}`)
  }
  const body = await response.text()

  console.log(body)
}

export async function getToken(): Promise<string | undefined> {
  let result: string | undefined
  try {
    const response = await fetch('https://v2.jinrishici.com/token', {
      signal: AbortSignal.timeout(REQUEST_TIMEOUT),
    })
    if (!response.ok) {
      throw new Error(`jinrishici token request failed: ${response.status}`)
    }
    const body = await response.text()
    const json = JSON.parse(body) as { status?: string; data?: string }
    if (json.status === 'success') {
      result = json.data
    }
  } catch (error) {
    console.log(error)
  }
  return result
}
