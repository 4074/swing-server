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
import '@/server/env'
import sharp from 'sharp'
import type { HydratedDocument } from 'mongoose'
import type { ImageSize, Post, Poetry, Publisher, CrawlerTarget } from '@/server/models'
import { CrawlerStatus, CrawlerTarget as CrawlerTargetModel, Post as PostModel, Poetry as PoetryModel, Publisher as PublisherModel } from '@/server/models'
import { PostService } from '@/server/services'
import { connectDB, disconnectDB } from '@/server/db'
import Utils from '@/server/utils/utils'
import log from '@/server/utils/logger'
import {
  MOBILE_USER_AGENT,
  fetchBuffer,
  fetchText,
  isDirectExecution,
} from './lib'

/* -------------------------------------------------------------------------- */
/*                             m.weibo.cn API shapes                          */
/* -------------------------------------------------------------------------- */

/** `https://m.weibo.cn/api/container/getIndex` */
const host = 'https://m.weibo.cn/api/container/getIndex'
/** `https://m.weibo.cn/statuses/extend` (long post text) */
const hostContent = 'https://m.weibo.cn/statuses/extend'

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

const weiboHeaders: Record<string, string> = {
  'User-Agent': MOBILE_USER_AGENT,
  Referer: 'https://m.weibo.cn/',
  'X-Requested-With': 'XMLHttpRequest',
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

export default async function weibo(): Promise<void> {
  const targets = await getTargets()

  if (!targets.length) {
    await CrawlerTargetModel.create({ key: DEFAULT_TARGET_KEY, from: 'weibo' })
  }

  for (const target of targets) {
    // The original loop had no error handling: one bad target killed the whole
    // crawl. Keep going instead and report the failure through the log model.
    try {
      const publisher = await saveUser(target)
      if (!publisher) {
        console.warn('[crawler/weibo] no user info for target', target.key)
        continue
      }
      await saveCards(target, publisher)
    } catch (error) {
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

async function saveUser(target: CrawlerTargetDoc): Promise<PublisherDoc | undefined> {
  const json = await getJSON({
    ...userParams,
    containerid: userParams.containerid + target.key,
    value: target.key,
  })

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

async function saveCards(target: CrawlerTargetDoc, publisher: PublisherDoc): Promise<PostDoc[]> {
  const json = await getJSON({
    ...cardParams,
    containerid: cardParams.containerid + target.key,
    value: target.key,
  })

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

    let content = await clearContent(mblog.text, id)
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
    .split(/[，。？；\.\s\r\n]/)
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

async function clearContent(source: string, id?: string): Promise<string> {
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
    if (statusId) {
      try {
        const body = await fetchText(hostContent + '?id=' + statusId, { headers: weiboHeaders })
        const json = JSON.parse(body) as WeiboLongTextResponse
        if (json.ok && json.data && json.data.longTextContent) {
          result = await clearContent(json.data.longTextContent)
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

async function getJSON(option: QueryParams): Promise<WeiboContainerData | undefined> {
  const url = host + '?' + Utils.createQueryString(option)

  let body: string
  try {
    body = await fetchText(url, { headers: weiboHeaders })
  } catch (error) {
    await log('server:crawler/weibo', 0, 'crawler', {
      url,
      message: errorMessage(error),
    }, 'error')
    return undefined
  }

  try {
    const json = JSON.parse(body) as WeiboContainerResponse
    if (json.ok === 1) {
      return json.data
    }

    await log('server:crawler/weibo', 0, 'crawler', {
      option,
      json,
    }, 'error')
    return undefined
  } catch (error) {
    await log('server:crawler/weibo', 0, 'crawler', {
      body,
      message: errorMessage(error),
    }, 'error')
    return undefined
  }
}

/**
 * Replacement for `request-image-size`: fetch the image and read its
 * dimensions through sharp metadata. Returns `undefined` on failure so one
 * broken image cannot abort a whole target.
 */
async function fetchImageSize(url: string): Promise<{ width: number; height: number } | undefined> {
  try {
    const buffer = await fetchBuffer(url, { headers: weiboHeaders })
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
    console.error('[crawler/weibo] failed:', error)
    process.exitCode = 1
  })
}
