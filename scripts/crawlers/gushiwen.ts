/**
 * gushiwen.org crawler/importer — port of the original
 * `yard-server/src/crawlers/gushiwen.js`.
 *
 * The original module ran `fetchCollection()` at import time and kept the other
 * stages (`fetchLinks`, `fetchPoetry`, `fetchAuthor`, `fetchCipai`,
 * `modifyPoetry`) as functions that had to be invoked by editing the bottom of
 * the file. This port keeps `fetchCollection` as the default action and exposes
 * the other stages through an optional CLI argument:
 *
 *   pnpm crawl:gushiwen            # same as before: build collections.json
 *   pnpm crawl:gushiwen links      # fetch links.json
 *   pnpm crawl:gushiwen poetry     # fetch poetrys.json
 *   pnpm crawl:gushiwen author     # fetch authors.json
 *   pnpm crawl:gushiwen cipai      # fetch cipai.json
 *   pnpm crawl:gushiwen genres     # classify 诗/词/文 into poetrys.json
 *
 * Modernisation: `request-promise` → native `fetch` (+ `AbortSignal.timeout`),
 * callback `fs.writeFile` → `fs/promises`, and the datasets are loaded lazily
 * through `tryReadJsonData` so a missing `DATA_DIR/gushiwen` checkout produces
 * a clear message instead of crashing at import time.
 */
import '@swing/core/env'
import fs from 'node:fs/promises'
import path from 'node:path'
import { load, type CheerioAPI } from 'cheerio'
import pinyin from 'pinyin'
import { config } from '@swing/core/config'
import { tryReadJsonData } from '@swing/core/utils/fs'
import Utils from '@swing/core/utils/utils'
import { fetchText, isDirectExecution } from './lib'

/** `https://so.gushiwen.org` */
const host = 'https://so.gushiwen.org'

/** Generated JSON datasets (`$DATA_DIR/gushiwen`, original `data/gushiwen`). */
const dataDir = path.resolve(config.paths.dataDir, 'gushiwen')
/** Downloaded HTML cache (`$RESOURCE_DIR/gushiwen`, original `resource/gushiwen`). */
const resourceDir = path.resolve(config.paths.resourceDir, 'gushiwen')

/** Cheerio selection type without reaching into the transitive `domhandler` package. */
type CheerioSelection = ReturnType<CheerioAPI>

interface GushiwenPoetry {
  url: string
  title: string
  dynasty: string
  author: string
  paragraphs: string[]
  desc: string
  id: string
  tags: string[]
  translate: string[]
  annotate: string[]
  appreciation: string[]
  background: string[]
  genre?: string
}

interface GushiwenAuthor {
  url?: string
  image?: string
  name: string
  letter: string
  desc: string
  dynasty: string
  poetry: string
  count: number
}

interface CollectionGroup {
  title: string
  data: string[]
}

interface CollectionItem {
  type: string
  key: string
  title: string
  url: string
  desc: string
  poetrys: CollectionGroup[]
  index?: number
}

interface CollectionSource {
  type: string
  key: string
  title: string
  url: string
  desc: string
}

/** Thrown when a dataset required by the requested stage is missing. */
class MissingDataError extends Error {
  constructor(filePath: string, hint: string) {
    super(`缺少数据文件：${filePath}\n${hint}`)
    this.name = 'MissingDataError'
  }
}

function dataFile(name: string): string {
  return path.join(dataDir, name)
}

function htmlFile(name: string): string {
  return path.join(resourceDir, 'html', name)
}

/* -------------------------------------------------------------------------- */
/*                              Dataset accessors                             */
/* -------------------------------------------------------------------------- */

function readDataset<T>(name: string): T | undefined {
  return tryReadJsonData<T>(dataFile(name))
}

/** `data/gushiwen/poetrys.json` — required by most stages. */
function loadPoetrysData(): GushiwenPoetry[] {
  const data = readDataset<GushiwenPoetry[]>('poetrys.json')
  if (!data) {
    throw new MissingDataError(
      dataFile('poetrys.json'),
      '古诗文数据集不随仓库提供。请先运行 `pnpm crawl:gushiwen links` 与 `pnpm crawl:gushiwen poetry`，'
      + '或把旧项目的 data/gushiwen/poetrys.json 放到该路径（可用 DATA_DIR 调整目录）。'
    )
  }
  return data
}

/** `data/gushiwen/links.json` — required to crawl poetry pages. */
function loadLinksData(): string[] {
  const data = readDataset<string[]>('links.json')
  if (!data) {
    throw new MissingDataError(
      dataFile('links.json'),
      '请先运行 `pnpm crawl:gushiwen links` 抓取诗词链接（该步骤只需要网络，不依赖其他数据集）。'
    )
  }
  return data
}

/** Best-effort links accessor for stages that can work with an empty list. */
function tryLoadLinks(): string[] {
  const data = readDataset<string[]>('links.json')
  if (!data) {
    console.warn('[crawler/gushiwen] 缺少 links.json，按空列表继续：', dataFile('links.json'))
    return []
  }
  return data
}

/** `data/gushiwen/cipai.json` — required by the genre classifier. */
function loadCipaiData(): string[] {
  const data = readDataset<string[]>('cipai.json')
  if (!data) {
    throw new MissingDataError(
      dataFile('cipai.json'),
      '请先运行 `pnpm crawl:gushiwen cipai` 抓取词牌数据。'
    )
  }
  return data
}

/* -------------------------------------------------------------------------- */
/*                             Source definitions                             */
/* -------------------------------------------------------------------------- */

const urls = ["/gushi/tangshi.aspx", "https://so.gushiwen.org/gushi/sanbai.aspx", "https://so.gushiwen.org/gushi/songsan.aspx", "/gushi/quansong.aspx", "https://so.gushiwen.org/gushi/songci.aspx", "/gushi/yuanqu.aspx", "https://so.gushiwen.org/gushi/shijiu.aspx", "https://so.gushiwen.org/gushi/xiaoxue.aspx", "/gushi/xiaoba.aspx", "/gushi/xiaoqi.aspx", "https://so.gushiwen.org/gushi/chuzhong.aspx", "https://so.gushiwen.org/gushi/gaozhong.aspx", "https://so.gushiwen.org/gushi/xiejing.aspx", "https://so.gushiwen.org/gushi/yongwu.aspx", "https://so.gushiwen.org/gushi/chuntian.aspx", "https://so.gushiwen.org/gushi/xiatian.aspx", "https://so.gushiwen.org/gushi/qiutian.aspx", "https://so.gushiwen.org/gushi/dongtian.aspx", "https://so.gushiwen.org/gushi/yu.aspx", "https://so.gushiwen.org/gushi/xue.aspx", "https://so.gushiwen.org/gushi/feng.aspx", "https://so.gushiwen.org/gushi/hua.aspx", "https://so.gushiwen.org/gushi/meihua.aspx", "https://so.gushiwen.org/gushi/hehua.aspx", "https://so.gushiwen.org/gushi/liushu.aspx", "https://so.gushiwen.org/gushi/yueliang.aspx", "https://so.gushiwen.org/gushi/shan.aspx", "https://so.gushiwen.org/gushi/shui.aspx", "https://so.gushiwen.org/gushi/changjiang.aspx", "https://so.gushiwen.org/gushi/huanghe.aspx", "https://so.gushiwen.org/gushi/ertong.aspx", "https://so.gushiwen.org/gushi/shanshui.aspx", "https://so.gushiwen.org/gushi/tianyuan.aspx", "https://so.gushiwen.org/gushi/biansai.aspx", "https://so.gushiwen.org/gushi/diming.aspx", "https://so.gushiwen.org/gushi/jieri.aspx", "https://so.gushiwen.org/gushi/chunjie.aspx", "https://so.gushiwen.org/gushi/yuanxiao.aspx", "https://so.gushiwen.org/gushi/qingming.aspx", "https://so.gushiwen.org/gushi/duanwu.aspx", "https://so.gushiwen.org/gushi/qixi.aspx", "https://so.gushiwen.org/gushi/zhongqiu.aspx", "https://so.gushiwen.org/gushi/chongyang.aspx", "https://so.gushiwen.org/gushi/shuqing.aspx", "/gushi/shanghuai.aspx", "https://so.gushiwen.org/gushi/huaigu.aspx", "https://so.gushiwen.org/gushi/aiguo.aspx", "https://so.gushiwen.org/gushi/songbie.aspx", "https://so.gushiwen.org/gushi/libie.aspx", "https://so.gushiwen.org/gushi/sixiang.aspx", "/gushi/sinian.aspx", "/gushi/aiqing.aspx", "/gushi/lizhi.aspx", "/gushi/zheli.aspx", "/gushi/guiyuan.aspx", "/gushi/laoshi.aspx", "/gushi/muqin.aspx", "/gushi/youqing.aspx", "/gushi/zhanzheng.aspx", "/gushi/youguo.aspx", "/gushi/wanyue.aspx", "/gushi/haofang.aspx", "/gushi/bibei.aspx", "https://so.gushiwen.org/gushi/cifu.aspx", "/gushi/quantang.aspx"]
urls.pop()
urls.pop()

const source = [
    {type: '教材', key: '小学古诗', title: '小学', url: 'https://so.gushiwen.org/gushi/xiaoxue.aspx', desc: '小学课本上的诗词'},
    {type: '教材', key: '初中古诗', title: '初中', url: 'https://so.gushiwen.org/gushi/chuzhong.aspx', desc: '初中课本上的诗词'},
    {type: '教材', key: '高中古诗', title: '高中', url: 'https://so.gushiwen.org/gushi/gaozhong.aspx', desc: '初中课本上的诗词'},

    {type: '典籍', key: '唐诗三百首', title: '唐诗三百', url: 'https://so.gushiwen.org/gushi/tangshi.aspx', desc: '清朝孙洙编撰的唐诗选集'},
    {type: '典籍', key: '宋词三百首', title: '宋词三百', url: 'https://so.gushiwen.org/gushi/songsan.aspx', desc: '晚清朱孝臧编撰的宋词选集'},
    {type: '典籍', key: '古诗十九首', title: '古诗十九', url: 'https://so.gushiwen.org/gushi/shijiu.aspx', desc: '南朝萧统编撰的五言诗选集'},
    {type: '典籍', key: '诗经', title: '诗经', url: 'https://so.gushiwen.org/gushi/shijing.aspx', desc: '中国最古老的诗歌总集'},
    {type: '典籍', key: '楚辞', title: '楚辞', url: 'https://so.gushiwen.org/gushi/chuci.aspx', desc: '首部浪漫主义诗歌总集'},
    {type: '典籍', key: '乐府', title: '乐府', url: 'https://so.gushiwen.org/gushi/yuefu.aspx', desc: '北宋郭茂倩编撰乐府歌辞总集'},

    {type: '流派', key: '婉约', title: '婉约', url: 'https://so.gushiwen.org/gushi/wanyue.aspx', desc: '寻寻觅觅，冷冷清清，凄凄惨惨戚戚'},
    {type: '流派', key: '豪放', title: '豪放', url: 'https://so.gushiwen.org/gushi/haofang.aspx', desc: '乱石穿空，惊涛拍岸，卷起千堆雪'},
    {type: '流派', key: '田园', title: '田园', url: 'https://so.gushiwen.org/gushi/tianyuan.aspx', desc: '采菊东篱下，悠然见南山'},
    {type: '流派', key: '边塞', title: '边塞', url: 'https://so.gushiwen.org/gushi/biansai.aspx', desc: '四面边声连角起，千嶂里，长烟落日孤城闭'},
    {type: '流派', key: '哲理', title: '哲理', url: 'https://so.gushiwen.org/gushi/zheli.aspx', desc: '人生得意须尽欢，莫使金樽空对月'},

    {type: '季节', key: '春天', title: '春天', url: 'https://so.gushiwen.org/gushi/chuntian.aspx', desc: '乱花渐欲迷人眼，浅草才能没马蹄'},
    {type: '季节', key: '夏天', title: '夏天', url: 'https://so.gushiwen.org/gushi/xiatian.aspx', desc: '懒摇白羽扇，裸袒青林中'},
    {type: '季节', key: '秋天', title: '秋天', url: 'https://so.gushiwen.org/gushi/qiutian.aspx', desc: '月落乌啼霜满天，江枫渔火对愁眠'},
    {type: '季节', key: '冬天', title: '冬天', url: 'https://so.gushiwen.org/gushi/dongtian.aspx', desc: '忽如一夜春风来，千树万树梨花开'},

    {type: '节日', key: '春节', title: '春节', url: 'https://so.gushiwen.org/gushi/chunjie.aspx', desc: '爆竹声中一岁除，春风送暖入屠苏'},
    {type: '节日', key: '元宵', title: '元宵', url: 'https://so.gushiwen.org/gushi/yuanxiao.aspx', desc: '凤箫声动，玉壶光转，一夜鱼龙舞'},
    {type: '节日', key: '寒食', title: '寒食', url: 'https://so.gushiwen.org/gushi/hanshi.aspx', desc: '春城无处不飞花，寒食东风御柳斜'},
    {type: '节日', key: '清明', title: '清明', url: 'https://so.gushiwen.org/gushi/qingming.aspx', desc: '清明时节雨纷纷，路上行人欲断魂'},
    {type: '节日', key: '端午', title: '端午', url: 'https://so.gushiwen.org/gushi/duanwu.aspx', desc: '楚人悲屈原，千载意未歇'},
    {type: '节日', key: '七夕', title: '七夕', url: 'https://so.gushiwen.org/gushi/qixi.aspx', desc: '迢迢牵牛星，皎皎河汉女'},
    {type: '节日', key: '中秋', title: '中秋', url: 'https://so.gushiwen.org/gushi/zhongqiu.aspx', desc: '人有悲欢离合，月有阴晴圆缺，此事古难全'},
    {type: '节日', key: '重阳', title: '重阳', url: 'https://so.gushiwen.org/gushi/chongyang.aspx', desc: '遥知兄弟登高处，遍插茱萸少一人'},

    {type: '物象', key: '写雨', title: '雨', url: 'https://so.gushiwen.org/gushi/yu.aspx', desc: '君问归期未有期，巴山夜雨涨秋池'},
    {type: '物象', key: '写雪', title: '雪', url: 'https://so.gushiwen.org/gushi/xue.aspx', desc: '北国风光，千里冰封，万里雪飘'},
    {type: '物象', key: '写风', title: '风', url: 'https://so.gushiwen.org/gushi/feng.aspx', desc: '不知细叶谁裁出，二月春风似剪刀'},
    {type: '物象', key: '写花', title: '花', url: 'https://so.gushiwen.org/gushi/hua.aspx', desc: '落花落，落花纷漠漠'},
    {type: '物象', key: '写鸟', title: '鸟', url: 'https://so.gushiwen.org/gushi/niao.aspx', desc: '两个黄鹂鸣翠柳，一行白鹭上青天'},

    {type: '物象', key: '梅花', title: '梅花', url: 'https://so.gushiwen.org/gushi/meihua.aspx', desc: '零落成泥碾作尘，只有香如故'},
    {type: '物象', key: '荷花', title: '荷花', url: 'https://so.gushiwen.org/gushi/hehua.aspx', desc: '接天莲叶无穷碧，映日荷花别样红'},
    {type: '物象', key: '菊花', title: '菊花', url: 'https://so.gushiwen.org/gushi/juhua.aspx', desc: '莫道不销魂，帘卷西风，人比黄花瘦'},
    {type: '物象', key: '柳树', title: '柳树', url: 'https://so.gushiwen.org/gushi/liushu.aspx', desc: '柳条折尽花飞尽，借问行人归不归'},
    {type: '物象', key: '月亮', title: '月亮', url: 'https://so.gushiwen.org/gushi/yueliang.aspx', desc: '海上生明月，天涯共此时'},

    {type: '物象', key: '写山', title: '山', url: 'https://so.gushiwen.org/gushi/shan.aspx', desc: '横看成岭侧成峰，远近高低各不同'},
    {type: '物象', key: '写水', title: '水', url: 'https://so.gushiwen.org/gushi/shui.aspx', desc: '孤帆远影碧空尽，唯见长江天际流'},
    {type: '物象', key: '写马', title: '马', url: 'https://so.gushiwen.org/gushi/ma.aspx', desc: '待君东去扫胡尘，为君一日行千里'},
    {type: '物象', key: '长江', title: '长江', url: 'https://so.gushiwen.org/gushi/changjiang.aspx', desc: '汉江回万里，派作九龙盘'},
    {type: '物象', key: '黄河', title: '黄河', url: 'https://so.gushiwen.org/gushi/huanghe.aspx', desc: '白日依山尽，黄河入海流'},

    {type: '情感', key: '爱国', title: '爱国', url: 'https://so.gushiwen.org/gushi/aiguo.aspx', desc: '三十功名尘与土，八千里路云和月'},
    {type: '情感', key: '离别', title: '离别', url: 'https://so.gushiwen.org/gushi/libie.aspx', desc: '多情自古伤离别，更那堪，冷落清秋节'},
    {type: '情感', key: '思乡', title: '思乡', url: 'https://so.gushiwen.org/gushi/sixiang.aspx', desc: '举头望明月，低头思故乡'},
    {type: '情感', key: '送别', title: '送别', url: 'https://so.gushiwen.org/gushi/songbie.aspx', desc: '莫愁前路无知己，天下谁人不识君'},
    {type: '情感', key: '爱情', title: '爱情', url: 'https://so.gushiwen.org/gushi/aiqing.aspx', desc: '蒹葭苍苍，白露为霜。所谓伊人，在水一方'},
    {type: '情感', key: '思念', title: '思念', url: 'https://so.gushiwen.org/gushi/sinian.aspx', desc: '遥怜小儿女，未解忆长安'},
    {type: '情感', key: '闺怨', title: '闺怨', url: 'https://so.gushiwen.org/gushi/guiyuan.aspx', desc: '物是人非事事休，欲语泪先流'},
    {type: '情感', key: '友情', title: '友情', url: 'https://so.gushiwen.org/gushi/youqing.aspx', desc: '海内存知己，天涯若比邻'},
    {type: '情感', key: '悼亡', title: '悼亡', url: 'https://so.gushiwen.org/gushi/daowang.aspx', desc: '可怜荒垄穷泉骨，曾有惊天动地文'}
]

/* -------------------------------------------------------------------------- */
/*                                 fetchLinks                                 */
/* -------------------------------------------------------------------------- */

export async function fetchLinks(): Promise<void> {
  const links: string[] = []

  for (const url of urls) {
    const list = await get(url)
    for (const link of list) {
      if (links.indexOf(link) < 0) {
        links.push(link)
      }
    }
  }

  await writeJsonData('links.json', links)

  async function get(url: string): Promise<string[]> {
    const body = await fetchText(getUrl(url))
    const $ = load(body)
    const result: string[] = []

    $('.main3 .sons a').each((_index, element) => {
      const link = $(element).attr('href')
      if (link && result.indexOf(link) < 0) {
        result.push(link)
      }
    })

    return result
  }
}

function getUrl(url: string): string {
  if (url.indexOf('http')) {
    url = host + url
  }
  return url
}

/* -------------------------------------------------------------------------- */
/*                                 fetchPoetry                                */
/* -------------------------------------------------------------------------- */

export async function fetchPoetry(): Promise<void> {
  const links = loadLinksData()
  const poetrys: GushiwenPoetry[] = []

  for (const link of links) {
    // if (!link || link.indexOf('shiwenv_') < 0 || poetrys_id_by_url[link]) {
    if (!link || link.indexOf('shiwenv_') < 0) {
      continue
    }
    const poetry = await get(link)
    console.log(links.indexOf(link), link)
    if (poetry) {
      poetrys.push(poetry)
    }
  }
  // poetrys.push(await get('/shiwenv_c90ff9ea5a71.aspx'))

  await writeJsonData('poetrys.json', poetrys)

  async function get(url: string): Promise<GushiwenPoetry> {
    const poetry: GushiwenPoetry = {
      url,
      title: '',
      dynasty: '',
      author: '',
      paragraphs: [],
      desc: '',
      id: '',
      tags: [],
      translate: [],
      annotate: [],
      appreciation: [],
      background: [],
    }

    const htmlPath = htmlFile(url.replace(/\//, '').replace('aspx', 'html'))

    let body = await readCachedHtml(htmlPath)
    if (!body) {
      body = await fetchText(getUrl(url))
      await writeCachedHtml(htmlPath, body)
    }

    const $ = load(body)

    const $sons = $('.main3 .sons')
    const $sonsArr = $sons.toArray()

    const $content = $sons.eq(0)
    poetry.url = url
    poetry.title = $content.find('.cont h1').text()

    poetry.dynasty = $content.find('.cont .source a').eq(0).text() || ''
    if (poetry.dynasty !== '五代' && poetry.dynasty !== '南北朝') {
      poetry.dynasty = poetry.dynasty.replace(/[代朝]/, '')
    }

    poetry.author = $content.find('.cont .source a').eq(1).text()
    poetry.paragraphs = []
    poetry.desc = ''

    const $contentP = $content.find('.contson p')
    if ($contentP.length) {
      if ($contentP.length === 1) {
        console.log($contentP.eq(0).html())
        poetry.paragraphs = getContent($contentP.eq(0).html())
      } else {
        poetry.desc = $contentP.eq(0).text()
        for (let i = 0; i < $contentP.length; i++) {
          poetry.paragraphs = poetry.paragraphs.concat(getContent($contentP.eq(i).html()))
        }
      }
    } else {
      poetry.paragraphs = getContent($content.find('.contson').html())
    }

    function getContent(source: string | null | undefined): string[] {
      const str = (source || '').replace(/\n/g, '')
      return str
        .split('<br>')
        .map((item) => {
          const $span = $('<span>' + item + '</span>')
          $span.remove('strong')
          return $span.text().replace(/\u3000/g, '')
        })
        .filter((item) => !!item)
    }

    poetry.id = Utils.md5(poetry.paragraphs.join(''))

    poetry.tags = []
    $content.find('.tag a').each((_index, element) => {
      const tag = $(element).text().trim()
      if (tag) {
        poetry.tags.push(tag)
      }
    })

    let $translate: CheerioSelection | false | null = null
    for (const element of $sonsArr) {
      const $sonsElement = $(element)
      const id = $sonsElement.attr('id') || ''
      if (id && id.indexOf('fanyiquan') >= 0) {
        $translate = await getTranslate(id.replace('fanyiquan', ''))
        if ($translate && $translate.length) {
          break
        }
      }
    }
    if (!$translate) {
      for (const element of $sonsArr) {
        const $sonsElement = $(element)
        const title = $sonsElement.find('h2').eq(0).text()
        if (title.indexOf('译') >= 0) {
          $translate = $sonsElement.find('.contyishang')
          break
        }
      }
    }

    poetry.translate = []
    poetry.annotate = []
    if ($translate) {
      $translate.find('strong').remove()
      poetry.translate = ($translate.find('p').eq(0).html() || '')
        .replace(/\n/g, '')
        .split('<br>')
        .filter((item) => !!item && item !== '译文' && item !== '注释')
        .map((item) => $('<span>' + item + '</span>').text().replace(/\u3000/g, ''))

      poetry.annotate = ($translate.find('p').eq(1).html() || '')
        .replace(/\n/g, '')
        .split('<br>')
        .filter((item) => !!item)
        .map((item) => $('<span>' + item + '</span>').text().replace(/\u3000/g, ''))
    }

    let $appreciation: CheerioSelection | false | null = null
    for (const element of $sonsArr) {
      const $sonsElement = $(element)
      const id = $sonsElement.attr('id') || ''
      if (id && id.indexOf('shangxiquan') >= 0) {
        $appreciation = await getAppreciation(id.replace('shangxiquan', ''))
        if ($appreciation && $appreciation.length) {
          break
        }
      }
    }
    if (!$appreciation) {
      for (const element of $sonsArr) {
        const $sonsElement = $(element)
        const title = $sonsElement.find('h2').eq(0).text()
        if (title.indexOf('赏') >= 0) {
          $appreciation = $sonsElement.find('.contyishang')
          break
        }
      }
    }
    poetry.appreciation = []
    if ($appreciation) {
      $appreciation.find('p').each((_index, element) => {
        const text = $(element).text().trim().replace(/▲$/, '')
        if (text) {
          poetry.appreciation.push(text)
        }
      })
    }

    let $background: CheerioSelection | null = null
    for (const element of $sonsArr) {
      const $sonsElement = $(element)
      const title = $sonsElement.find('h2').eq(0).text()
      if (title.indexOf('背景') >= 0) {
        $background = $sonsElement.find('.contyishang')
        break
      }
    }

    poetry.background = []
    if ($background) {
      $background.find('p').each((_index, element) => {
        const text = $(element).text().trim()
        if (text) {
          poetry.background.push(text)
        }
      })
    }

    return poetry
  }

  async function getTranslate(id: string): Promise<CheerioSelection | false> {
    const htmlPath = htmlFile('ajaxfanyi_id_' + id + '.html')

    let body = await readCachedHtml(htmlPath)
    if (!body) {
      console.log('request getTranslate', id)
      const url = 'https://so.gushiwen.org/shiwen2017/ajaxfanyi.aspx?id=' + id
      body = (await fetchText(url)) || ' '
      await writeCachedHtml(htmlPath, body)
    }

    if (!body.trim()) return false
    const $ = load(body)
    return $('.contyishang')
  }

  async function getAppreciation(id: string): Promise<CheerioSelection | false> {
    const htmlPath = htmlFile('ajaxshangxi_id_' + id + '.html')

    let body = await readCachedHtml(htmlPath)
    if (!body) {
      console.log('request getAppreciation', id)
      const url = 'https://so.gushiwen.org/shiwen2017/ajaxshangxi.aspx?id=' + id
      body = (await fetchText(url)) || ' '
      await writeCachedHtml(htmlPath, body)
    }

    if (!body.trim()) return false
    const $ = load(body)
    return $('.contyishang')
  }
}

/* -------------------------------------------------------------------------- */
/*                                 fetchAuthor                                */
/* -------------------------------------------------------------------------- */

export async function fetchAuthor(): Promise<void> {
  const url = 'https://so.gushiwen.org/authors/Default.aspx?p='
  const authors: Record<string, GushiwenAuthor> = {}
  const poetrysData = loadPoetrysData()
  const poetrysDataByKey: Record<string, GushiwenPoetry[]> = {}

  for (const poetry of poetrysData) {
    if (!poetrysDataByKey[poetry.author]) {
      poetrysDataByKey[poetry.author] = []
    }
    poetrysDataByKey[poetry.author].push(poetry)
  }

  for (let i = 1; i <= 354; i++) {
    console.log(i)
    const group = await get(i)
    for (const author of group) {
      const items = poetrysDataByKey[author.name]
      if (items) {
        author.dynasty = items[0].dynasty
        author.poetry = (items[0].paragraphs[0] || '').replace(/。$/, '')
        author.count = items.length
      } else {
        author.dynasty = ''
        author.poetry = ''
        author.count = 0
      }
    }

    for (const item of group) {
      authors[item.name] = item
    }
  }

  await writeJsonData('authors.json', Object.values(authors))

  async function get(page: number): Promise<GushiwenAuthor[]> {
    const htmlPath = htmlFile('author_' + page + '.html')

    let body = await readCachedHtml(htmlPath)
    if (!body) {
      body = await fetchText(url + page)
      await writeCachedHtml(htmlPath, body)
    }

    const $ = load(body)
    const $listArr = $('.sonspic .cont').toArray()

    const result: GushiwenAuthor[] = []
    for (const element of $listArr) {
      const $el = $(element)

      const name = $el.find('p').eq(0).text().replace(/\n/g, '')
      const letters = pinyin(name, { style: pinyin.STYLE_FIRST_LETTER })
      const letter = (letters[0] && letters[0][0]) || ''

      const author: GushiwenAuthor = {
        url: $el.find('.divimg a').attr('href'),
        image: $el.find('img').eq(0).attr('src'),
        name,
        letter: letter.toUpperCase(),
        desc: '',
        dynasty: '',
        poetry: '',
        count: 0,
      }

      const $desc = $el.find('p').eq(1)
      $desc.find('a').remove()
      author.desc = $desc.text()

      result.push(author)
    }

    return result
  }
}

/* -------------------------------------------------------------------------- */
/*                               fetchCollection                              */
/* -------------------------------------------------------------------------- */

export async function fetchCollection(): Promise<void> {
  const poetrysIdByUrl = loadPoetrysIdByUrl()
  const links = tryLoadLinks()
  const collections: CollectionItem[] = []
  const linksCount = links.length
  let index = 0

  for (const item of source) {
    const collection = await get(item)
    collection.index = index++
    collections.push(collection)
  }

  console.log(links.length)
  await writeJsonData('collections.json', collections)

  if (linksCount < links.length) {
    await writeJsonData('links.json', links)
    console.log('save links file success')
  }

  async function get(item: CollectionSource): Promise<CollectionItem> {
    const collection: CollectionItem = { ...item, poetrys: [] }

    const urlParts = item.url.split('/')
    const id = urlParts[urlParts.length - 1]

    const htmlPath = htmlFile('collection_' + id + '.html')

    let body = await readCachedHtml(htmlPath)
    if (!body) {
      body = await fetchText(item.url)
    }

    const $ = load(body)

    for (const element of $('.main3 .sons .typecont').toArray()) {
      const $group = $(element)
      const group: CollectionGroup = {
        title: $group.find('.bookMl').text().replace(/\n/g, ''),
        data: [],
      }

      $group.find('a').each((_index, anchor) => {
        const link = $(anchor).attr('href')
        if (link && poetrysIdByUrl[link]) {
          group.data.push(poetrysIdByUrl[link])
        } else {
          console.log('can not find', link)
          // if (l && links.indexOf(l) < 0) {
          //     links.push(l)
          // }
        }
      })

      collection.poetrys.push(group)
    }

    return collection
  }
}

/** Build the `url → poetry id` index used by `fetchCollection` (original module-level). */
function loadPoetrysIdByUrl(): Record<string, string> {
  const poetrysIdByUrl: Record<string, string> = {}
  const poetrysData = loadPoetrysData()
  for (const poetry of poetrysData) {
    poetrysIdByUrl[poetry.url] = poetry.id
  }
  return poetrysIdByUrl
}

/* -------------------------------------------------------------------------- */
/*                                  fetchCipai                                */
/* -------------------------------------------------------------------------- */

export async function fetchCipai(): Promise<void> {
  const url = 'https://www.gushiwen.org/zhishi/cipai.aspx'
  const htmlPath = htmlFile('cipai.html')

  let body = await readCachedHtml(htmlPath)
  if (!body) {
    body = await fetchText(url)
    await writeCachedHtml(htmlPath, body)
  }

  const $ = load(body)
  const cipai: string[] = []

  const anchors = $('.main3 .typecont a').toArray()
  for (const anchor of anchors) {
    cipai.push($(anchor).text().replace(/(^\s)|(\s$)/g, ''))
  }

  await writeJsonData('cipai.json', cipai)
}

/* -------------------------------------------------------------------------- */
/*                                modifyPoetry                                */
/* -------------------------------------------------------------------------- */

export async function modifyPoetry(): Promise<void> {
  const poetrysData = loadPoetrysData()
  const cipai = loadCipaiData()

  for (const item of poetrysData) {
    item.paragraphs = item.paragraphs.map((paragraph) =>
      paragraph.replace(/(^\s+)|(\s+$)/g, '').replace(/[(（].*[)）]$/g, '')
    )
    let genre = '诗'

    const c = item.title.split('·')[0]
    if (cipai.indexOf(c) >= 0) {
      genre = '词'
    } else {
      const first = item.paragraphs[0]
      if (first) {
        const arr = first.replace(/。$/, '').replace(/，|。|？|！/g, '--split--').split('--split--')
        if (arr.length > 2) {
          const firstLength = arr[0].length
          let equal = true
          for (const part of arr) {
            if (part.length !== firstLength) {
              equal = false
              break
            }
          }

          if (!equal) {
            genre = '词'
          }
        }

        const wordLimit = item.author === '柳永' ? 20 : 10
        if (arr.length > wordLimit) {
          genre = '文'
        }
      }
    }

    item.genre = genre
  }

  await writeJsonData('poetrys.json', poetrysData)
}

/* -------------------------------------------------------------------------- */
/*                                  File I/O                                  */
/* -------------------------------------------------------------------------- */

async function readCachedHtml(filePath: string): Promise<string | undefined> {
  try {
    return await fs.readFile(filePath, 'utf8')
  } catch {
    return undefined
  }
}

async function writeCachedHtml(filePath: string, body: string): Promise<void> {
  try {
    await fs.mkdir(path.dirname(filePath), { recursive: true })
    await fs.writeFile(filePath, body, 'utf8')
  } catch (error) {
    console.error('[crawler/gushiwen] 写入 HTML 缓存失败:', filePath, error)
  }
}

async function writeJsonData(name: string, data: unknown): Promise<void> {
  const filePath = dataFile(name)
  await fs.mkdir(path.dirname(filePath), { recursive: true })
  await fs.writeFile(filePath, JSON.stringify(data), 'utf8')
  console.log('save file success', filePath)
}

/* -------------------------------------------------------------------------- */
/*                              Direct execution                              */
/* -------------------------------------------------------------------------- */

async function run(): Promise<void> {
  const commands: Record<string, () => Promise<void>> = {
    links: fetchLinks,
    poetry: fetchPoetry,
    author: fetchAuthor,
    collection: fetchCollection,
    cipai: fetchCipai,
    genres: modifyPoetry,
  }

  const command = (process.argv[2] || 'collection').toLowerCase()
  const handler = commands[command]
  if (!handler) {
    throw new Error(
      `未知命令：${command}，可用命令：${Object.keys(commands).join(' | ')}`
    )
  }

  await handler()
}

if (isDirectExecution(import.meta.url)) {
  run().catch((error) => {
    if (error instanceof MissingDataError) {
      console.error('[crawler/gushiwen]', error.message)
    } else {
      console.error('[crawler/gushiwen] failed:', error)
    }
    process.exitCode = 1
  })
}
