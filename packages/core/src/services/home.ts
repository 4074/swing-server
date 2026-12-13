import moment from 'moment'
import { type KrSide } from '@swing/shared'
import Lunar from '../utils/lunar'
import { type Types } from 'mongoose'
import {
  Author,
  HomeCard,
  HomeKrPre,
  Poetry,
  Post,
  Publisher,
  User,
  UserReadHistory,
  type HomeCardData,
} from '../models'
import Utils from '../utils/utils'
import * as PoetryService from './poetry'

export interface HomeListParams {
  uid?: number
  afterId?: number
  beforeId?: number
}

export interface HomeKrParams {
  mode: string
  author: string
  title: string
  content: string[]
  pid?: Types.ObjectId | string
  image?: string
  side?: KrSide
  color?: string
}

export interface HomeKrPreParams {
  mode: string
  author: string
  title: string
  content: string[]
  dateid: number
  image?: string
  side?: KrSide
  color?: string
}

interface ReadRankItem {
  uid: string
  minute: number
  count: number
  score?: number
  user?: unknown
}

interface ReadRankData {
  title: string
  description: string
  data: ReadRankItem[]
}

export async function list(params: HomeListParams = {}, refresh = false) {
  void refresh
  const limit = 15
  let list
  if (params.afterId) {
    list = await HomeCard.find({ status: 1, id: { $lt: params.afterId } })
      .sort({ id: -1 })
      .limit(limit)
  } else if (params.beforeId) {
    list = await HomeCard.find({ status: 1, id: { $gt: params.beforeId } }).sort({ id: -1 })
  } else {
    list = await HomeCard.find({ status: 1 }).sort({ id: -1 }).limit(limit)
  }

  const result: HomeCardData[] = []

  for (const a of list) {
    const item = a.toObject() as unknown as HomeCardData

    if (item.type === 'readRank') {
      if (item.data.data && item.data.data.length) {
        const top5 = item.data.data.slice(0, 5)
        const inTop5 = !!top5.find((i: HomeCardData) => i.user.id === params.uid)
        let inAll: HomeCardData | null = null

        if (inTop5) {
          if (item.data.data.length > 5) {
            top5.push(item.data.data[5])
          }
        } else {
          for (const l of item.data.data) {
            if (l.user.id === params.uid) {
              inAll = l
              break
            }
          }
          if (inAll) {
            top5.push(inAll)
          }
        }

        item.data.data = top5
      } else {
        // no data
        continue
      }
    }

    if (item.type === 'hotPost') {
      let poetry: unknown = {}
      if (item.data.pid) {
        poetry = await PoetryService.findById(item.data.pid)
      }
      const post = await Post.findOne({ id: item.data.id, status: 1 })
      if (!post) continue

      let author: unknown
      if (post.from === 'user') {
        const user = await User.findOne({ id: item.data.uid })
        if (user) {
          author = user.toLite()
        }
      } else if (post.from === 'publisher') {
        const publisher = await Publisher.findOne({ id: item.data.uid })
        if (publisher) {
          author = publisher.toLite()
        }
      }
      if (!author) continue

      item.data.poetry = poetry
      item.data.author = author
    }

    result.push(item)
  }

  return result
}

export async function createKr(params: HomeKrParams) {
  const now = new Date()
  const desc = [Lunar.format(Lunar.solarToLunar(now), 'TMd')]

  const term = Utils.getTerm(now)
  if (term) desc.push(term)

  if (desc[0].indexOf('五月初五') >= 0) {
    desc.push('端午')
  } else if (desc[0].indexOf('七月初七') >= 0) {
    desc.push('七夕')
  } else if (desc[0].indexOf('八月十五') >= 0) {
    desc.push('中秋')
  } else if (desc[0].indexOf('九月初九') >= 0) {
    desc.push('重阳')
  } else if (desc[0].indexOf('腊月初八') >= 0) {
    desc.push('腊八')
  } else if (desc[0].indexOf('腊月') >= 0) {
    const next = Lunar.format(
      Lunar.solarToLunar(new Date(now.getTime() + 3600 * 1000 * 24)),
      'TMd'
    )
    if (next.indexOf('正月初一') >= 0) {
      desc.push('除夕')
    }
  }

  console.log(params)
  let poetry
  if (params.pid) {
    poetry = await Poetry.findOne({ _id: params.pid })
  } else {
    poetry = await Poetry.findOne({
      author: params.author,
      title: params.title,
    })
  }

  const data = {
    // The original dereferenced the (possibly missing) poetry as well.
    id: poetry!._id,
    mode: params.mode,
    title: '五时一刻·' + params.mode,
    description: desc.join(' '),
    author: params.author,
    content: params.content,
    ...(params.image ? { image: params.image } : {}),
    ...(params.side ? { side: params.side } : {}),
    ...(params.color ? { color: params.color } : {}),
  }

  return HomeCard.create({
    type: 'kr',
    data,
  })
}

export async function createKrFromPre(mode?: string, dateid?: number) {
  let pre: HomeKrParams | null | undefined
  if (mode && dateid) {
    const found = await HomeKrPre.findOne({ mode, dateid })
    pre = found ? found.toObject() : undefined
  }
  if (!pre) {
    pre = await getPreAuto()
  }
  if (pre) {
    return createKr(pre)
  }
}

export async function getPreAuto(): Promise<HomeKrParams | undefined> {
  const authors = await Author.find({ count: { $gt: 1 }, desc: { $exists: true, $ne: '' } })
  const now = new Date()
  const mode = now.getHours() > 12 ? '夕' : '朝'

  let result: HomeKrParams | undefined
  while (!result) {
    const index = Math.floor(Math.random() * authors.length)
    const name = authors[index].name
    // `genre` is not part of the ported Poetry schema (it was not in the
    // original schema either): with `strictQuery: true` Mongoose strips it from
    // the filter exactly like the original Mongoose 5 build did.
    const poetrys = await Poetry.find({
      author: name,
      genre: { $in: ['诗', '词'] },
    } as unknown as { author: string })

    if (poetrys.length > 0) {
      const poetry = poetrys[Math.floor(Math.random() * poetrys.length)]
      if (poetry.paragraphs.length > 0) {
        const paragraph = poetry.paragraphs[Math.floor(Math.random() * poetry.paragraphs.length)]
        const content = paragraph.split(/[，。？！]/).filter((i) => !!i)
        if (content.length >= 2 && content.length <= 4) {
          result = {
            mode,
            pid: poetry._id,
            author: name,
            title: poetry.title,
            content,
          }
        }
      }
    }
  }

  return result
}

export async function createKrPre(params: HomeKrPreParams) {
  const data = {
    mode: params.mode,
    title: params.title,
    author: params.author,
    dateid: params.dateid,
    content: params.content,
    ...(params.image ? { image: params.image } : {}),
    ...(params.side ? { side: params.side } : {}),
    ...(params.color ? { color: params.color } : {}),
  }

  return HomeKrPre.create(data)
}

export async function createReadRank(uid?: string | number) {
  const end = moment().utcOffset(8)
  const start = moment().utcOffset(8).add(-7, 'days')
  const history = await UserReadHistory.find()
    .where('date')
    .lte(end.valueOf())
    .gte(start.valueOf())

  const result: ReadRankData = {
    title: '阅读排行',
    description: `${start.month() + 1}.${start.date()} ~ ${end.month() + 1}.${end.date()} 诗词阅读时间`,
    data: [],
  }
  const userDuration: Record<string, number> = {}
  const userCount: Record<string, number> = {}

  for (const item of history) {
    if (!userDuration[item.uid]) userDuration[item.uid] = 0
    if (!userCount[item.uid]) userCount[item.uid] = 0
    userCount[item.uid] += 1
    userDuration[item.uid] += item.duration
  }

  let rank: ReadRankItem[] = []
  for (const u of Object.keys(userDuration)) {
    rank.push({
      uid: u,
      minute: userDuration[u],
      count: userCount[u],
    })
  }
  rank = rank.sort((a, b) => (a.count >= b.count ? -1 : 1))

  result.data = rank //.slice(0, 6)

  if (uid && !result.data.find((i) => i.uid === uid)) {
    const currentIndex = rank.findIndex((i) => i.uid === uid)
    if (currentIndex > 0) {
      result.data[result.data.length - 1] = {
        ...rank[currentIndex],
        score: currentIndex + 1,
      }
    }
  }

  for (let i = 0, len = result.data.length; i < len; i++) {
    const user = await User.findOne({ id: Number(result.data[i].uid) })
    if (user) {
      result.data[i].user = user.toLite()
    }
    if (!result.data[i].score) {
      result.data[i].score = i + 1
    }
    result.data[i].minute = Math.round(result.data[i].minute / 60)
  }

  return HomeCard.create({
    type: 'readRank',
    data: result,
  })
}

export async function createHotPost(hours: number) {
  const end = moment().utcOffset(8)
  const start = moment().utcOffset(8).add(-hours, 'hours')
  const posts = await Post.find({ pid: { $exists: true } })
    .where('date')
    .lte(end.valueOf())
    .gte(start.valueOf())
    .sort({ viewCount: -1 })
    .limit(100)

  if (!posts.length) return
  posts.sort((a, b) => {
    const ascore = (a.likes.length + a.comments.length) * 10 + a.viewCount
    const bscore = (b.likes.length + b.comments.length) * 10 + b.viewCount
    return ascore > bscore ? -1 : 1
  })
  const post = posts[0]

  const result = {
    title: '同学在说',
    description: `三人行，必有我师焉`,
    id: post.id,
    uid: post.uid,
    content: post.content,
    image: post.images[0],
    pid: post.pid,
    date: post.date,
  }

  return HomeCard.create({
    type: 'hotPost',
    data: result,
  })
}
