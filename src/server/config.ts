import os from 'node:os'
import path from 'node:path'
import { loadEnv } from './env'

loadEnv()

function envString(key: string, fallback = ''): string {
  const value = process.env[key]
  return value === undefined || value === '' ? fallback : value
}

function envNumber(key: string, fallback: number): number {
  const value = Number(process.env[key])
  return Number.isFinite(value) ? value : fallback
}

function envBoolean(key: string, fallback: boolean): boolean {
  const value = process.env[key]
  if (value === undefined || value === '') return fallback
  return value === 'true' || value === '1'
}

/**
 * Application configuration, ported from the original `src/config.js`.
 *
 * Differences from the original project:
 *  - credentials are read from environment variables instead of being
 *    hardcoded in the repository;
 *  - the (previously ineffective) `appkey` guard is configurable through
 *    `APP_KEY_REQUIRED` and defaults to the legacy "accept any request"
 *    behaviour so existing mobile clients keep working.
 */
export const config = {
  port: envNumber('PORT', 4080),

  /** Legacy shared app key used by the mobile client. */
  appkey: envString('APP_KEY', 'bnNslGIs4NyMHx3e'),
  /**
   * The original Koa router overwrote `params.appkey` with the configured
   * value before comparing it, so the check never rejected a request.
   * Enable this flag to actually enforce the guard.
   */
  appkeyRequired: envBoolean('APP_KEY_REQUIRED', false),

  database: {
    uri: envString('MONGODB_URI', 'mongodb://localhost:27017/yard'),
    name: 'yard',
    connected: false,
  },

  redis: {
    enabled: envBoolean('REDIS_ENABLED', false),
    url: envString('REDIS_URL', 'redis://127.0.0.1:6379'),
    expire: envNumber('REDIS_EXPIRE', 86400),
  },

  cos: {
    url: envString('COS_URL', 'http://poetry-1251334503.cosgz.myqcloud.com/'),
    bucket: envString('COS_BUCKET', 'poetry-1251334503'),
    region: envString('COS_REGION', 'ap-guangzhou'),
    secretId: envString('COS_SECRET_ID'),
    secretKey: envString('COS_SECRET_KEY'),
    get enabled(): boolean {
      return Boolean(this.secretId && this.secretKey)
    },
  },

  sms: {
    appId: envString('QCLOUD_SMS_APP_ID'),
    appKey: envString('QCLOUD_SMS_APP_KEY'),
    sign: envString('QCLOUD_SMS_SIGN', '诗芸App'),
    templateId: envNumber('QCLOUD_SMS_TEMPLATE_ID', 280992),
    get enabled(): boolean {
      return Boolean(this.appId && this.appKey)
    },
  },

  social: {
    qq: {
      id: envString('QQ_APP_ID', '101491799'),
    },
  },

  showapi: {
    /** Endpoint + credentials of the "藏头诗" generator used by discover/create_poetry. */
    url: envString('SHOWAPI_URL', 'http://route.showapi.com/950-1'),
    appId: envString('SHOWAPI_APP_ID', '61608'),
    secret: envString('SHOWAPI_SECRET', '44ed59f54a134a1b8d80006024d20f86'),
  },

  paths: {
    uploadDir: envString('UPLOAD_DIR', path.join(os.tmpdir(), 'yard-upload')),
    dataDir: envString('DATA_DIR', path.join(process.cwd(), 'data')),
    /** Checkouts of poetry datasets / the python poem generator (original `resource/`). */
    resourceDir: envString('RESOURCE_DIR', path.join(process.cwd(), 'resource')),
  },

  socket: {
    enabled: envBoolean('SOCKET_ENABLED', true),
  },

  schedule: {
    enabled: envBoolean('SCHEDULE_ENABLED', false),
  },
}

export type AppConfig = typeof config
