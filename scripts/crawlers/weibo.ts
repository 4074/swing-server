/**
 * Weibo crawler — port of the original `yard-server/src/crawlers/weibo.js`.
 *
 * Behaviour is preserved except for the documented modernisations:
 *  - `request-promise` / `request-image-size` are replaced by native `fetch`
 *    (with `AbortSignal.timeout`) and `sharp(buffer).metadata()`;
 *  - one failing target no longer aborts the whole crawl (per-target try/catch);
 *  - network failures are logged and skipped instead of throwing.
 *
 * The default export is imported dynamically by the scheduler
 * (`src/server/schedule/index.ts`) and is also runnable standalone through
 * `pnpm crawl:weibo`.
 */
import '@swing/core/env'
import sharp from 'sharp'
import type { HydratedDocument } from 'mongoose'
import type { ImageSize, Post, Poetry, Publisher, CrawlerTarget } from '@swing/core/models'
import { CrawlerStatus, CrawlerTarget as CrawlerTargetModel, Post as PostModel, Poetry as PoetryModel, Publisher as PublisherModel } from '@swing/core/models'
import { PostService } from '@swing/core/services'
import { config } from '@swing/core/config'
import { connectDB, disconnectDB } from '@swing/core/db'
import Utils from '@swing/core/utils/utils'
import log from '@swing/core/utils/logger'
import {
  HttpError,
  MOBILE_USER_AGENT,
  fetchBuffer,
  fetchResponse,
  isDirectExecution,
} from './lib'

/* -------------------------------------------------------------------------- */
/*                             m.weibo.cn API shapes                          */
/* -------------------------------------------------------------------------- */

/** `https://m.weibo.cn/api/container/getIndex` */
const host = 'https://m.weibo.cn/api/container/getIndex'
/** `https://m.weibo.cn/statuses/extend` (long post text) */
const hostContent = 'https://m.weibo.cn/statuses/extend'
/** `https://m.weibo.cn/api/config` (session / XSRF-TOKEN bootstrap) */
const hostConfig = 'https://m.weibo.cn/api/config'

const cardParams = {
  type: 'uid',
  containerid: '107603',
}

const userParams = {
  type: 'uid',
  containerid: '100505',
}

/** Account inserted when the `crawler_target` collection is empty. */
const DEFAULT_TARGET_KEY = '2804506181'

/** Headers sent when probing Weibo CDN images (never includes auth cookies). */
const weiboImageHeaders: Record<string, string> = {
  'User-Agent': MOBILE_USER_AGENT,
  Referer: 'https://m.weibo.cn/',
}

interface WeiboConfigResponse {
  data?: {
    login?: boolean
    st?: string
  }
}

/**
 * Thrown when `m.weibo.cn` rejects requests due to missing/expired session
 * credentials (HTTP 432 or `{ ok: -100 }` login redirect).
 */
export class WeiboAuthError extends Error {
  readonly status?: number
  readonly code?: number

  constructor(message: string, details: { status?: number; code?: number } = {}) {
    super(message)
    this.name = 'WeiboAuthError'
    this.status = details.status
    this.code = details.code
  }
}

/** Parse a browser `Cookie` header string into a `name -> value` map. */
export function parseCookieString(raw: string): Map<string, string> {
  const cookies = new Map<string, string>()
  const cleaned = raw.trim().replace(/^cookie:\s*/i, '')
  if (!cleaned) return cookies

  for (const part of cleaned.split(';')) {
    const trimmed = part.trim()
    if (!trimmed) continue
    const eq = trimmed.indexOf('=')
    if (eq <= 0) continue
    const name = trimmed.slice(0, eq).trim()
    const value = trimmed.slice(eq + 1).trim()
    if (!name) continue
    if (value === 'deleted') {
      cookies.delete(name)
    } else {
      cookies.set(name, value)
    }
  }

  return cookies
}

export interface WeiboSessionOptions {
  cookie?: string
  requestDelayMs?: number
  fetchImpl?: typeof fetchResponse
  sleepImpl?: (ms: number) => Promise<void>
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function extractSetCookies(response: Response): string[] {
  const headers = response.headers as Headers & { getSetCookie?: () => string[] }
  if (typeof headers.getSetCookie === 'function') {
    return headers.getSetCookie()
  }
  const single = response.headers.get('set-cookie')
  return single ? [single] : []
}

/**
 * Stateful HTTP session for `m.weibo.cn`.
 *
 * `m.weibo.cn/api/container/getIndex` returns HTTP 432 or `{ ok: -100 }` when
 * called without a valid logged-in session (`SUB` cookie), matching PWA headers
 * (`MWeibo-Pwa`, `X-XSRF-TOKEN`, `Referer`), or request pacing. This session:
 *  - maintains a cookie jar initialised from `WEIBO_COOKIE`;
 *  - bootstraps/refreshes `XSRF-TOKEN` & `WEIBOCN_FROM` via `/api/config`;
 *  - paces requests to avoid rate-limit HTTP 432 responses;
 *  - retries a transient HTTP 432 once after refreshing `/api/config`, then
 *    raises `WeiboAuthError` so the crawl stops instead of hammering all targets.
 */
export class WeiboSession {
  readonly cookies: Map<string, string>
  private readonly requestDelayMs: number
  private readonly fetchImpl: typeof fetchResponse
  private readonly sleepImpl: (ms: number) => Promise<void>
  private st = ''
  private initialized = false
  private lastRequestAt = 0

  constructor(options: WeiboSessionOptions = {}) {
    const rawCookie = options.cookie ?? process.env.WEIBO_COOKIE ?? config.weibo.cookie
    this.cookies = parseCookieString(rawCookie)
    this.requestDelayMs = Math.max(0, options.requestDelayMs ?? config.weibo.requestDelayMs)
    this.fetchImpl = options.fetchImpl ?? fetchResponse
    this.sleepImpl = options.sleepImpl ?? defaultSleep
  }

  hasAuthCookie(): boolean {
    return this.cookies.has('SUB')
  }

  serializeCookies(): string {
    return Array.from(this.cookies.entries())
      .map(([name, value]) => `${name}=${value}`)
      .join('; ')
  }

  buildHeaders(referer = 'https://m.weibo.cn/'): Record<string, string> {
    const headers: Record<string, string> = {
      'User-Agent': MOBILE_USER_AGENT,
      Accept: 'application/json, text/plain, */*',
      'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
      Referer: referer,
      'X-Requested-With': 'XMLHttpRequest',
      'MWeibo-Pwa': '1',
    }

    const cookieHeader = this.serializeCookies()
    if (cookieHeader) {
      headers.Cookie = cookieHeader
    }

    const xsrf = this.cookies.get('XSRF-TOKEN') || this.st
    if (xsrf) {
      headers['X-XSRF-TOKEN'] = xsrf
    }

    return headers
  }

  mergeSetCookies(response: Response): void {
    for (const raw of extractSetCookies(response)) {
      const pair = raw.split(';')[0]?.trim()
      if (!pair) continue
      const eq = pair.indexOf('=')
      if (eq <= 0) continue
      const name = pair.slice(0, eq).trim()
      const value = pair.slice(eq + 1).trim()
      if (!name) continue
      if (value === 'deleted') {
        this.cookies.delete(name)
      } else {
        this.cookies.set(name, value)
      }
    }
  }

  async refreshConfig(): Promise<boolean> {
    this.initialized = true
    try {
      const response = await this.fetchImpl(hostConfig, {
        headers: this.buildHeaders('https://m.weibo.cn/'),
      })
      this.mergeSetCookies(response)
      const body = await response.text()
      const json = JSON.parse(body) as WeiboConfigResponse
      if (json.data?.st) {
        this.st = json.data.st
      }
      return Boolean(json.data?.login)
    } catch {
      return false
    }
  }

  private async pace(): Promise<void> {
    if (this.requestDelayMs <= 0) return
    const now = Date.now()
    if (this.lastRequestAt > 0) {
      const elapsed = now - this.lastRequestAt
      if (elapsed < this.requestDelayMs) {
        await this.sleepImpl(this.requestDelayMs - elapsed)
      }
    }
    this.lastRequestAt = Date.now()
  }

  async fetchText(url: string, referer = 'https://m.weibo.cn/'): Promise<string> {
    if (!this.initialized) {
      await this.refreshConfig()
    }

    for (let attempt = 0; attempt < 2; attempt++) {
      await this.pace()
      try {
        const response = await this.fetchImpl(url, {
          headers: this.buildHeaders(referer),
        })
        this.mergeSetCookies(response)
        return await response.text()
      } catch (error) {
        if (error instanceof HttpError && error.status === 432) {
          if (attempt === 0) {
            await this.refreshConfig()
            await this.sleepImpl(Math.max(this.requestDelayMs, 2000))
            continue
          }
          const hint = this.hasAuthCookie()
            ? 'WEIBO_COOKIE may be expired or rate-limited — refresh it from a logged-in m.weibo.cn session.'
            : 'WEIBO_COOKIE is not configured — copy the Cookie header (including SUB=...) from a logged-in m.weibo.cn session into .env.local.'
          throw new WeiboAuthError(
            `m.weibo.cn returned HTTP 432 for ${url}. ${hint}`,
            { status: 432 }
          )
        }
        throw error
      }
    }

    throw new WeiboAuthError(`m.weibo.cn returned HTTP 432 for ${url}.`, { status: 432 })
  }
}

interface WeiboUserInfo {
  screen_name: string
  avatar_hd: string
  cover_image_phone: string
}

interface WeiboGeo {
  width?: number | string
  height?: number | string
}

interface WeiboPicture {
  url?: string
  geo?: WeiboGeo
  large?: {
    url?: string
    geo?: WeiboGeo
  }
}

interface WeiboMblog {
  isTop?: boolean
  text: string
  created_at: string
  pics?: WeiboPicture[]
}

interface WeiboCard {
  card_type: number
  itemid?: string
  mblog?: WeiboMblog
}

interface WeiboContainerData {
  userInfo?: WeiboUserInfo
  cards?: WeiboCard[]
}

interface WeiboContainerResponse {
  ok?: number
  msg?: string
  url?: string
  data?: WeiboContainerData
}

interface WeiboLongTextResponse {
  ok?: number
  data?: {
    longTextContent?: string
  }
}

type QueryParams = Record<string, string | number>

/* -------------------------------------------------------------------------- */
/*                                     Types                                  */
/* -------------------------------------------------------------------------- */

type CrawlerTargetDoc = HydratedDocument<CrawlerTarget>
type PublisherDoc = HydratedDocument<Publisher>
type PostDoc = HydratedDocument<Post>
type PoetryDoc = HydratedDocument<Poetry>

/** Fields passed to `PostService.create` (matches the original `pushData` list). */
interface WeiboPostParams {
  uid: number
  date: number
  from: string
  fromId: string
  content: string
  thumbnails: string[]
  images: string[]
  imageSizes: ImageSize[]
  link?: string
  pid?: string
}

/* -------------------------------------------------------------------------- */
/*                                Crawl entry                                 */
/* -------------------------------------------------------------------------- */

export default async function weibo(session = new WeiboSession()): Promise<void> {
  let targets = await getTargets()

  if (!targets.length) {
    const created = await CrawlerTargetModel.create({ key: DEFAULT_TARGET_KEY, from: 'weibo' })
    targets = [created]
  }

  const loggedIn = await session.refreshConfig()
  if (!loggedIn && !session.hasAuthCookie()) {
    console.warn(
      '[crawler/weibo] WEIBO_COOKIE is not set (missing SUB cookie); ' +
      'm.weibo.cn requires a valid session cookie to avoid HTTP 432 / login redirects.'
    )
  }

  for (const target of targets) {
    // The original loop had no error handling: one bad target killed the whole
    // crawl. Keep going on per-target failures, but stop immediately on session
    // auth/432 errors so we do not hammer m.weibo.cn with doomed requests.
    try {
      const publisher = await saveUser(target, session)
      if (!publisher) {
        console.warn('[crawler/weibo] no user info for target', target.key)
        continue
      }
      await saveCards(target, publisher, session)
    } catch (error) {
      if (error instanceof WeiboAuthError) {
        throw error
      }
      console.error('[crawler/weibo] target failed:', target.key, error)
      await log('server:crawler/weibo', 0, 'crawler', {
        target: target.key,
        message: errorMessage(error),
      }, 'error')
    }
  }
}

async function getTargets() {
  return CrawlerTargetModel.find({ from: 'weibo', status: 1 })
}

async function saveUser(
  target: CrawlerTargetDoc,
  session: WeiboSession
): Promise<PublisherDoc | undefined> {
  const referer = `https://m.weibo.cn/u/${target.key}`
  const json = await getJSON(
    {
      ...userParams,
      containerid: userParams.containerid + target.key,
      value: target.key,
    },
    session,
    referer
  )

  if (json && json.userInfo) {
    let publisher = await PublisherModel.findOne({ key: target.key, from: 'weibo' })
    if (!publisher) {
      publisher = new PublisherModel()
      publisher.key = target.key
      publisher.from = 'weibo'
    }

    publisher.username = json.userInfo.screen_name
    publisher.avatar = json.userInfo.avatar_hd
    publisher.cover = json.userInfo.cover_image_phone

    return publisher.save()
  }

  return undefined
}

async function saveCards(
  target: CrawlerTargetDoc,
  publisher: PublisherDoc,
  session: WeiboSession
): Promise<PostDoc[]> {
  const referer = `https://m.weibo.cn/u/${target.key}`
  const json = await getJSON(
    {
      ...cardParams,
      containerid: cardParams.containerid + target.key,
      value: target.key,
    },
    session,
    referer
  )

  const result: PostDoc[] = []

  if (!json || !json.cards) return result

  for (const card of json.cards) {
    if (card.card_type !== 9 || !card.mblog || card.mblog.isTop) continue

    const id = card.itemid
    if (!id) continue

    const mblog = card.mblog
    let has = await CrawlerStatus.findOne({ key: id, from: 'weibo' })
    if (!has) {
      has = await PostModel.findOne({ from: 'publisher', fromId: id })
    }

    if (has) {
      console.log('Has post', id)
      continue
    }

    const thumbnails: string[] = []
    const images: string[] = []
    const imageSizes: ImageSize[] = []

    let content = await clearContent(mblog.text, id, session)
    const time = Utils.agoToTime(mblog.created_at)

    if (content.length > 160 || forbiddenContent(content)) continue

    if (!time) {
      await log('server:crawler/weibo', 0, 'crawler', {
        target: target.key,
        message: 'time format is inconrrect',
      }, 'warning')
      continue
    }

    if (Array.isArray(mblog.pics)) {
      for (const pic of mblog.pics) {
        let imageUrl = pic.url
        if (!imageUrl) continue

        let w = toImageDimension(pic.geo?.width)
        let h = toImageDimension(pic.geo?.height)

        thumbnails.push(imageUrl)

        if (pic.large) {
          imageUrl = pic.large.url || imageUrl
          w = toImageDimension(pic.large.geo?.width) || w
          h = toImageDimension(pic.large.geo?.height) || h
        }

        if ((!w || !h) && imageUrl) {
          const size = await fetchImageSize(imageUrl)
          if (size) {
            w = size.width
            h = size.height
          }
        }

        if (imageUrl && w && h) {
          images.push(imageUrl)
          imageSizes.push({ w, h })
        }
      }
    }

    if (images.length === 0) {
      // log('server:crawler/weibo', 0, 'crawler', {
      //     target,
      //     message: 'no images'
      // }, 'warning')
      continue
    }

    // 'uid date content thumbnails images imageSizes pid'
    const idArr = id.split('_-_')
    let link: string | undefined
    if (idArr.length === 2) {
      link = 'https://m.weibo.cn/detail/' + idArr[1]
    }

    let pid: string | undefined
    const poetry = await getPoetryFromContent(content)
    if (poetry) {
      pid = String(poetry._id)
      if (content.length >= poetry.paragraphs.join('').length * 0.8) {
        content = ''
      }
    }

    has = await PostModel.findOne({ from: 'publisher', fromId: id })
    if (has) {
      console.log('Has post', id)
      continue
    }

    const params: WeiboPostParams = {
      uid: publisher.id,
      date: time,
      from: 'publisher',
      fromId: id,
      content,
      thumbnails,
      images,
      imageSizes,
    }
    if (link) params.link = link
    if (pid) params.pid = pid

    const post = await PostService.create(params, false)

    if (post) {
      await CrawlerStatus.create({ key: id, from: 'weibo' })
      result.push(post)
    }
  }

  return result
}

/* -------------------------------------------------------------------------- */
/*                                Content helpers                             */
/* -------------------------------------------------------------------------- */

async function getPoetryFromContent(content: string): Promise<PoetryDoc | null> {
  const arr = content
    .split(/[，。？；.\s\r\n]/)
    .map((item) => item.trim())
    .filter((item) => item.length >= 4)

  const list: Record<string, { data: PoetryDoc; count: number }> = {}
  for (const sentence of arr) {
    const poetrys = await PoetryModel.find({
      paragraphs: new RegExp('.*' + sentence + '.*'),
      genre: { $in: ['诗', '词'] },
    } as unknown as Parameters<typeof PoetryModel.find>[0])

    for (const poetry of poetrys) {
      const key = String(poetry._id)
      if (!list[key]) {
        list[key] = {
          data: poetry,
          count: 1,
        }
      } else {
        list[key].count += 1
      }
    }
  }

  // The original sorted by `count` with a broken comparator — preserved on
  // purpose so poetry matching behaves exactly like the Koa service did.
  const ranked = Object.values(list).sort((a, b) => (a.count >= b.count ? -1 : 1))
  let poetry: PoetryDoc | null = null

  if (ranked.length) {
    poetry = ranked[0].data
  }

  await log('server:crawler/weibo', 0, 'recommend poetry', {
    content,
    list: ranked,
    poetry,
  })

  return poetry
}

function forbiddenContent(source: string): boolean {
  return /#每日一减#/.test(source) || /瘦下来/.test(source)
}

async function clearContent(source: string, id?: string, session?: WeiboSession): Promise<string> {
  let result = source

  result = result.replace(/<br \/>/g, '\n')
  result = result.replace(/<[^>]+>/g, '')

  if (/^【/.test(result) && /】\s*$/.test(result)) {
    result = result.replace(/^【\s*/, '').replace(/】\s*$/, '')
  }

  if (/^“/.test(result) && /”\s*$/.test(result)) {
    result = result.replace(/^“\s*/, '').replace(/”\s*$/, '')
  }

  result = Utils.unescape(result)

  if (/\.\.\.全文$/.test(result)) {
    const statusId = id ? id.split('_-_')[1] : undefined
    if (statusId && session) {
      try {
        const body = await session.fetchText(
          hostContent + '?id=' + statusId,
          'https://m.weibo.cn/detail/' + statusId
        )
        const json = JSON.parse(body) as WeiboLongTextResponse
        if (json.ok && json.data && json.data.longTextContent) {
          result = await clearContent(json.data.longTextContent, undefined, session)
        }
      } catch {
        // The original swallowed every long-text error here as well.
      }
    }
  }

  return result
}

/* -------------------------------------------------------------------------- */
/*                              Network helpers                               */
/* -------------------------------------------------------------------------- */

async function getJSON(
  option: QueryParams,
  session: WeiboSession,
  referer = 'https://m.weibo.cn/'
): Promise<WeiboContainerData | undefined> {
  const url = host + '?' + Utils.createQueryString(option)

  let body: string
  try {
    body = await session.fetchText(url, referer)
  } catch (error) {
    await log('server:crawler/weibo', 0, 'crawler', {
      url,
      message: errorMessage(error),
    }, 'error')
    if (error instanceof WeiboAuthError) {
      throw error
    }
    return undefined
  }

  let json: WeiboContainerResponse
  try {
    json = JSON.parse(body) as WeiboContainerResponse
  } catch (error) {
    await log('server:crawler/weibo', 0, 'crawler', {
      body,
      message: errorMessage(error),
    }, 'error')
    return undefined
  }

  if (json.ok === 1) {
    return json.data
  }

  await log('server:crawler/weibo', 0, 'crawler', {
    option,
    json,
  }, 'error')

  if (json.ok === -100) {
    const hint = session.hasAuthCookie()
      ? 'WEIBO_COOKIE has expired — copy a fresh Cookie header from a logged-in m.weibo.cn session.'
      : 'Set WEIBO_COOKIE (including SUB=...) from a logged-in m.weibo.cn session in .env.local.'
    throw new WeiboAuthError(
      `m.weibo.cn requires authentication (ok: -100) for ${url}. ${hint}`,
      { code: -100 }
    )
  }

  return undefined
}

/**
 * Replacement for `request-image-size`: fetch the image and read its
 * dimensions through sharp metadata. Returns `undefined` on failure so one
 * broken image cannot abort a whole target.
 */
async function fetchImageSize(url: string): Promise<{ width: number; height: number } | undefined> {
  try {
    const buffer = await fetchBuffer(url, { headers: weiboImageHeaders })
    const metadata = await sharp(buffer).metadata()
    if (!metadata.width || !metadata.height) return undefined
    return { width: metadata.width, height: metadata.height }
  } catch (error) {
    console.warn('[crawler/weibo] failed to read image size:', url, errorMessage(error))
    return undefined
  }
}

/** Normalise `geo.width` / `geo.height` (number or numeric string) to a number. */
function toImageDimension(value: number | string | undefined): number {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : 0
  }
  if (typeof value === 'string') {
    const parsed = parseInt(value)
    return Number.isFinite(parsed) ? parsed : 0
  }
  return 0
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/* -------------------------------------------------------------------------- */
/*                             Direct execution                              */
/* -------------------------------------------------------------------------- */

async function runDirect(): Promise<void> {
  await connectDB()
  try {
    await weibo()
  } finally {
    await disconnectDB().catch(() => undefined)
  }
}

if (isDirectExecution(import.meta.url)) {
  runDirect().catch((error) => {
    if (error instanceof WeiboAuthError) {
      console.error('[crawler/weibo]', error.message)
    } else {
      console.error('[crawler/weibo] failed:', error)
    }
    process.exitCode = 1
  })
}
