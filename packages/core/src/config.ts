import { getWorkspaceRoot } from './env'
import os from 'node:os'
import path from 'node:path'

const workspaceRoot = getWorkspaceRoot()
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
    wechat: {
      appId: envString('WECHAT_APP_ID', 'wx8fe4d27caabf2c86'),
      appSecret: envString('WECHAT_APP_SECRET'),
    },
    weibo: {
      appKey: envString('WEIBO_APP_KEY', '3179435101'),
      appSecret: envString('WEIBO_APP_SECRET'),
    },
    qq: {
      id: envString('QQ_APP_ID', '101491799'),
    },
    apple: {
      teamId: envString('APPLE_TEAM_ID', 'A7SERSCQNW'),
      bundleId: envString('APPLE_BUNDLE_ID', 'name.4074.poetry'),
    },
  },

  showapi: {
    /** Endpoint + credentials of the "藏头诗" generator used by discover/create_poetry. */
    url: envString('SHOWAPI_URL', 'http://route.showapi.com/950-1'),
    appId: envString('SHOWAPI_APP_ID'),
    secret: envString('SHOWAPI_SECRET'),
  },

  paths: {
    uploadDir: envString('UPLOAD_DIR', path.join(os.tmpdir(), 'yard-upload')),
    dataDir: envString('DATA_DIR', path.join(workspaceRoot, 'data')),
    /** Checkouts of poetry datasets / the python poem generator (original `resource/`). */
    resourceDir: envString('RESOURCE_DIR', path.join(workspaceRoot, 'resource')),
  },

  admin: {
    port: envNumber('ADMIN_PORT', 3000),
    cookieName: envString('ADMIN_COOKIE_NAME', 'swing_admin_session'),
    sessionSecret: envString('ADMIN_SESSION_SECRET'),
    sessionMaxAgeDays: envNumber('ADMIN_SESSION_MAX_AGE_DAYS', 7),
  },

  socket: {
    enabled: envBoolean('SOCKET_ENABLED', true),
  },

  schedule: {
    enabled: envBoolean('SCHEDULE_ENABLED', false),
  },

  weibo: {
    /**
     * Cookie header from a logged-in `m.weibo.cn` session (must include `SUB=...`).
     * Required by `m.weibo.cn/api/container/getIndex` to avoid HTTP 432 / login redirects.
     */
    cookie: envString('WEIBO_COOKIE'),
    /** Delay in milliseconds between consecutive Weibo API calls to avoid HTTP 432 rate limiting. */
    requestDelayMs: envNumber('WEIBO_REQUEST_DELAY_MS', 1500),
  },
}

export type AppConfig = typeof config
