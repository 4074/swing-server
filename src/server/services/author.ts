import type { HydratedDocument, QueryFilter, Types } from 'mongoose'
import { Author } from '@/server/models'
import { getCache } from '@/server/utils/redis'
import Utils from '@/server/utils/utils'

const CACHE_KEY = {
  list: 'AuthorService/list/',
}

export const famousName = '屈原 宋玉 曹操 曹植 左思 陶渊明 谢灵运 鲍照 谢朓 庾信 王勃 陈子昂 王维 孟浩然 王昌龄 高适 岑参 李白 杜甫 刘长卿 韦应物 韩愈 柳宗元 刘禹锡 白居易 元稹 张籍 王建 李贺 杜牧 李商隐 温庭筠 李煜 欧阳修 范仲淹 王安石 柳永 晏殊 晏几道 苏轼 黄庭坚 秦观 周邦彦 李清照 陆游 杨万里 范成大 辛弃疾 姜夔 文天祥 元好问 马致远 赵孟頫 萨都剌 王冕 高启 陈子龙 夏完淳 顾炎武 钱谦益 吴伟业 王士祯 袁枚 黄景仁 纳兰性德 龚自珍 黄遵宪 秋瑾 苏曼殊'
  .split(' ')
  .filter((item) => !!item)

type AuthorPlain = Author & { _id: Types.ObjectId }

interface AuthorGroup {
  letter: string
  data: Array<AuthorPlain | HydratedDocument<Author>>
}

/**
 * Port of the original `src/services/AuthorService.js`.
 *
 * NOTE: the original only *read* from Redis here (no `setCache`), which is
 * preserved as-is.
 */
export async function list(
  params: QueryFilter<Author> = {},
  refresh = false
): Promise<HydratedDocument<Author>[]> {
  const cache_key = CACHE_KEY.list + Utils.md5(params)

  if (!refresh) {
    const cache = await getCache<HydratedDocument<Author>[]>(cache_key)
    if (cache) {
      console.info('Read cache from', cache_key)
      return cache
    }
  }

  return Author.find(params).exec()
}

export async function findByName(name: string) {
  return Author.findOne({ name }).exec()
}

export async function listGrouped(
  params: QueryFilter<Author> = {},
  grouped = true,
  refresh = false
): Promise<AuthorGroup[]> {
  void params
  void grouped
  void refresh

  const data = await Author.find({ count: { $gt: 0 } })
    .select('-desc')
    .exec()

  const group: Record<string, { letter: string; data: AuthorPlain[] }> = {}
  const famousAuth: Array<HydratedDocument<Author>> = []

  for (const item of data) {
    if (!item.letter || !item.count) continue

    if (!group[item.letter]) {
      group[item.letter] = {
        letter: item.letter,
        data: [],
      }
    }
    group[item.letter].data.push(item.toObject())

    if (famousName.includes(item.name) && item.count >= 5) {
      famousAuth.push(item)
    }
  }

  const result: AuthorGroup[] = Object.values(group)
  result.sort((a, b) => (a.letter <= b.letter ? -1 : 1))
  for (const item of result) {
    item.data.sort((a, b) => (a.name <= b.name ? -1 : 1))
  }

  famousAuth.sort((a, b) =>
    famousName.indexOf(a.name) <= famousName.indexOf(b.name) ? -1 : 1
  )
  result.unshift({
    letter: '名',
    data: famousAuth,
  })

  return result
}
