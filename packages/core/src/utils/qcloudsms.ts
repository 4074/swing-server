import crypto from 'node:crypto'
import { config } from '../config'

/**
 * Minimal Tencent Cloud SMS (qcloudsms) client.
 *
 * Ported from the original `qcloudsms_js` usage in `UserService.sendCode`,
 * using native `fetch` instead of the deprecated package.
 */
export interface SmsSendOptions {
  appId?: string
  appKey?: string
  nationCode?: number | string
  phoneNumber: string | number
  templateId?: number | string
  params: (string | number)[]
  sign?: string
  extend?: string
  ext?: string
}

export interface SmsSendResult {
  result: number
  errmsg: string
  [key: string]: unknown
}

function getRandom(): number {
  return Math.round(Math.random() * 99999)
}

function getCurrentTime(): number {
  return Math.floor(Date.now() / 1000)
}

export function calculateSignature(
  appkey: string,
  random: number | string,
  time: number,
  phoneNumbers: (string | number)[]
): string {
  return crypto
    .createHash('sha256')
    .update(
      'appkey=' + appkey + '&random=' + random + '&time=' + time + '&mobile=' + phoneNumbers.join(','),
      'utf-8'
    )
    .digest('hex')
}

export async function sendWithParam(options: SmsSendOptions): Promise<SmsSendResult> {
  const appId = options.appId ?? config.sms.appId
  const appKey = options.appKey ?? config.sms.appKey
  const sign = options.sign ?? config.sms.sign
  const templateId = options.templateId ?? config.sms.templateId
  const nationCode = String(options.nationCode ?? 86)
  const mobile = String(options.phoneNumber)

  if (!appId || !appKey) {
    throw new Error('SMS is not configured (QCLOUD_SMS_APP_ID / QCLOUD_SMS_APP_KEY)')
  }

  const random = getRandom()
  const time = getCurrentTime()
  const url =
    'https://yun.tim.qq.com/v5/tlssmssvr/sendsms?sdkappid=' + appId + '&random=' + random

  const body = {
    tel: {
      nationcode: nationCode,
      mobile,
    },
    sign,
    tpl_id: parseInt(String(templateId)),
    params: options.params,
    sig: calculateSignature(appKey, random, time, [mobile]),
    time,
    extend: options.extend ?? '',
    ext: options.ext ?? '',
  }

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  })

  const text = await response.text()
  if (!response.ok) {
    throw new Error(`SMS HTTP ${response.status}: ${text}`)
  }

  return JSON.parse(text) as SmsSendResult
}

const api = { sendWithParam }

export default api
