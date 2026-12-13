import crypto from 'node:crypto'
import moment from 'moment'
import { config } from '../config'

/**
 * Tiny typed client for ShowAPI (used by the "藏头诗" discover feature).
 *
 * Replaces the unmaintained `showapi-sdk` npm package, keeping the same
 * signing algorithm: sort all request parameters, concatenate `key + value`
 * for non-empty values, append the secret and MD5 the result.
 */
export interface ShowapiResponse {
  showapi_res_code: number
  showapi_res_error?: string
  showapi_res_body?: {
    list?: string[]
    [key: string]: unknown
  }
}

export interface ShowapiCallOptions {
  url?: string
  appId?: string
  secret?: string
  timeout?: number
}

function createSecretParams(
  options: Record<string, string>,
  appId: string,
  secret: string
): Record<string, string> {
  const params: Record<string, string> = {
    ...options,
    showapi_appid: appId,
    showapi_timestamp: moment().format('YYYYMMDDHHmmss'),
  }

  const sorted = Object.keys(params).sort()
  let base = ''
  for (const key of sorted) {
    const value = params[key]
    if (key && value) {
      base += key + value
    }
  }
  base += secret

  return {
    ...params,
    showapi_sign: crypto.createHash('md5').update(base).digest('hex'),
  }
}

export async function post(
  options: Record<string, string>,
  callOptions: ShowapiCallOptions = {}
): Promise<ShowapiResponse> {
  const url = callOptions.url ?? config.showapi.url
  const appId = callOptions.appId ?? config.showapi.appId
  const secret = callOptions.secret ?? config.showapi.secret
  const timeout = callOptions.timeout ?? 5000

  if (!appId || !secret) {
    return {
      showapi_res_code: -1,
      showapi_res_error: 'showapi appId or secret is not configured',
    }
  }

  const params = createSecretParams(options, appId, secret)
  const form = new FormData()
  for (const key of Object.keys(params)) {
    form.append(key, params[key])
  }

  try {
    const response = await fetch(url, {
      method: 'POST',
      body: form,
      signal: AbortSignal.timeout(timeout),
    })
    if (!response.ok) {
      return {
        showapi_res_code: -1,
        showapi_res_error: `HTTP ${response.status} ${response.statusText}`,
      }
    }
    return (await response.json()) as ShowapiResponse
  } catch (error) {
    return {
      showapi_res_code: -1,
      showapi_res_error: error instanceof Error ? error.message : String(error),
    }
  }
}

const api = { post }

export default api
