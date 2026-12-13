 
/**
 * Seed the `pickup_matches` collection for the 诗词接龙 (poem match) game.
 * Port of `src/tools/pickup/pickup.js`.
 *
 * WARNING: like the original `PickupMatch.remove()`, the script replaces the
 * whole collection (`deleteMany({})`) before inserting the matches.
 *
 * It needs the `poetrys` collection to be imported first
 * (`pnpm db:insert-poetry`). The original crashed with a `TypeError` when a
 * referenced poem was missing; this port exits with a clear message instead.
 *
 * The in-file match/answer arrays below are copied verbatim from the original.
 */
import '@swing/core/env'
import { connectDB, disconnectDB } from '@swing/core/db'
import { PickupMatch, type PickupQuestion } from '@swing/core/models'
import { PoetryService } from '@swing/core/services'

interface PickupSourceQuestion {
  a: string
  t: string
  p: string
}

interface PickupSourceItem {
  q: PickupSourceQuestion[]
  s: { a: string; t: string }
  c: number
}

const one: PickupSourceItem[] = [
    {
        q: [{
            a: '李白',
            t: '静夜思',
            p: '举头望明月'
        }, {
            a: '骆宾王',
            t: '咏鹅',
            p: '曲项向天歌'
        }],
        s: {
            a: '王维',
            t: '画'
        },
        c: 18
    },
    {
        q: [{
            a: '孟浩然',
            t: '春晓',
            p: '春眠不觉晓'
        }, {
            a: '杨万里',
            t: '小池',
            p: '小荷才露尖尖角'
        }],
        s: {
            a: '高鼎',
            t: '村居'
        },
        c: 18
    },
    {
        q: [{
            a: '杜甫',
            t: '春夜喜雨',
            p: '好雨知时节'
        }, {
            a: '白朴',
            t: '天净沙·秋',
            p: '孤村落日残霞'
        }],
        s: {
            a: '佚名',
            t: '采薇(节选)'
        },
        c: 18
    },
    {
        q: [{
            a: '杜牧',
            t: '山行',
            p: '停车坐爱枫林晚'
        }, {
            a: '李白',
            t: '赠汪伦',
            p: '桃花潭水深千尺'
        }],
        s: {
            a: '苏轼',
            t: '赠刘景文'
        },
        c: 24
    },
    {
        q: [{
            a: '李白',
            t: '望庐山瀑布',
            p: '疑是银河落九天'
        }, {
            a: '杜甫',
            t: '绝句',
            p: '两个黄鹂鸣翠鸟'
        }],
        s: {
            a: '乐府诗集',
            t: '敕勒歌'
        },
        c: 24
    },
    {
        q: [{
            a: '杨万里',
            t: '宿新市徐公店',
            p: '篱落疏疏一径深'
        }, {
            a: '叶绍翁',
            t: '夜书所见',
            p: '江上秋风动客情'
        }],
        s: {
            a: '',
            t: ''
        },
        c: 24
    },
    {
        q: [{
            a: '李白',
            t: '望天门山',
            p: '两岸青山相对出'
        }, {
            a: '胡令能',
            t: '小儿垂钓',
            p: '侧坐莓苔草映身'
        }],
        s: {
            a: '',
            t: ''
        },
        c: 24
    },
    {
        q: [{
            a: '王维',
            t: '九月九日忆山东兄弟',
            p: '每逢佳节倍思亲'
        }, {
            a: '苏轼',
            t: '饮湖上初晴后雨二首·其二',
            p: '欲把西湖比西子'
        }],
        s: {
            a: '',
            t: ''
        },
        c: 24
    },
    {
        q: [{
            a: '贺知章',
            t: '咏柳 / 柳枝词',
            p: '二月春风似剪刀'
        }, {
            a: '林杰',
            t: '乞巧',
            p: '牵牛织女渡河桥'
        }],
        s: {
            a: '',
            t: ''
        },
        c: 24
    },
    {
        q: [{
            a: '李商隐',
            t: '嫦娥',
            p: '碧海青天夜夜心'
        }, {
            a: '朱熹',
            t: '春日',
            p: '万紫千红总是春'
        }],
        s: {
            a: '孟郊',
            t: '游子吟'
        },
        c: 24
    },
    {
        q: [{
            a: '陆游',
            t: '游山西村',
            p: '山重水复疑无路'
        }, {
            a: '李白',
            t: '黄鹤楼送孟浩然之广陵',
            p: '烟花三月下扬州'
        }],
        s: {
            a: '',
            t: ''
        },
        c: 24
    },
    {
        q: [{
            a: '王维',
            t: '送元二使安西 / 渭城曲',
            p: '劝君更尽一杯酒'
        }, {
            a: '苏轼',
            t: '题西林壁',
            p: '只缘身在此山中'
        }],
        s: {
            a: '孟浩然',
            t: '过故人庄'
        },
        c: 24
    },
    {
        q: [{
            a: '刘禹锡',
            t: '望洞庭',
            p: '遥望洞庭山水色'
        }, {
            a: '范成大',
            t: '四时田园杂兴·其二',
            p: '唯有蜻蜓蛱蝶飞'
        }],
        s: {
            a: '李白',
            t: '独坐敬亭山'
        },
        c: 24
    },
    {
        q: [{
            a: '白居易',
            t: '忆江南·江南好',
            p: '日出江花红似火'
        }, {
            a: '翁卷',
            t: '乡村四月',
            p: '子规声里雨如烟'
        }],
        s: {
            a: '张志和',
            t: '渔歌子·西塞山前白鹭飞'
        },
        c: 24
    },
    {
        q: [{
            a: '毛泽东',
            t: '卜算子·咏梅',
            p: '待到山花烂漫时'
        }, {
            a: '张籍',
            t: '秋思',
            p: '洛阳城里见秋风'
        }],
        s: {
            a: '纳兰性德',
            t: '长相思·山一程'
        },
        c: 24
    },
    {
        q: [{
            a: '王安石',
            t: '泊船瓜洲',
            p: '春风又绿江南岸'
        }, {
            a: '刘禹锡',
            t: '浪淘沙·九曲黄河万里沙',
            p: '浪淘风簸白天涯'
        }],
        s: {
            a: '',
            t: ''
        },
        c: 24
    },
    {
        q: [{
            a: '吕岩',
            t: '牧童',
            p: '草铺横野六七里'
        }, {
            a: '杨万里',
            t: '舟过安仁',
            p: '一叶渔船两小童'
        }],
        s: {
            a: '',
            t: ''
        },
        c: 24
    },
    {
        q: [{
            a: '白居易',
            t: '忆江南·江南好',
            p: '日出江花红似火'
        }, {
            a: '翁卷',
            t: '乡村四月',
            p: '子规声里雨如烟'
        }],
        s: {
            a: '辛弃疾',
            t: '清平乐·村居'
        },
        c: 24
    },
    {
        q: [{
            a: '辛弃疾',
            t: '西江月·夜行黄沙道中',
            p: '稻花香里说丰年'
        }, {
            a: '杜甫',
            t: '江畔独步寻花·其六',
            p: '黄四娘家花满溪'
        }],
        s: {
            a: '皮日休',
            t: '天竺寺八月十五日夜桂子'
        },
        c: 24
    },
    {
        q: [{
            a: '王昌龄',
            t: '芙蓉楼送辛渐',
            p: '洛阳亲友如相问'
        }, {
            a: '杜甫',
            t: '闻官军收河南河北',
            p: '漫卷诗书喜欲狂'
        }],
        s: {
            a: '曹植',
            t: '七步诗'
        },
        c: 24
    },
    {
        q: [{
            a: '王安石',
            t: '元日',
            p: '春风送暖入屠苏'
        }, {
            a: '苏轼',
            t: '浣溪沙·游蕲水清泉寺',
            p: '潇潇暮雨子规啼'
        }],
        s: {
            a: '',
            t: ''
        },
        c: 24
    },
    {
        q: [{
            a: '于谦',
            t: '石灰吟',
            p: '千锤万凿出深山'
        }, {
            a: '郑燮',
            t: '竹石',
            p: '任尔东西南北风'
        }],
        s: {
            a: '',
            t: ''
        },
        c: 24
    },
    {
        q: [{
            a: '马致远',
            t: '天净沙·秋思',
            p: '枯藤老树昏鸦'
        }, {
            a: '白居易',
            t: '钱塘湖春行',
            p: '浅草才能没马蹄'
        }],
        s: {
            a: '王湾',
            t: '次北固山下'
        },
        c: 24
    },
    {
        q: [{
            a: '辛弃疾',
            t: '西江月·夜行黄沙道中',
            p: '稻花香里说丰年'
        }, {
            a: '杨万里',
            t: '过松源晨炊漆公店',
            p: '一山放过一山拦'
        }],
        s: {
            a: '曹操',
            t: '观沧海'
        },
        c: 24
    },
    {
        q: [{
            a: '李白',
            t: '闻王昌龄左迁龙标遥有此寄',
            p: '杨花落尽子规啼'
        }, {
            a: '朱熹',
            t: '观书有感二首·其一',
            p: '为有源头活水来'
        }],
        s: {
            a: '',
            t: ''
        },
        c: 24
    },
    {
        q: [{
            a: '李商隐',
            t: '夜雨寄北',
            p: '何当共剪西窗烛'
        }, {
            a: '杜牧',
            t: '泊秦淮',
            p: '夜泊秦淮近酒家'
        }],
        s: {
            a: '',
            t: ''
        },
        c: 24
    },
    {
        q: [{
            a: '苏轼',
            t: '浣溪沙·游蕲水清泉寺',
            p: '松间沙路净无泥'
        }, {
            a: '李清照',
            t: '如梦令·常记溪亭日暮',
            p: '沉醉不知归路'
        }],
        s: {
            a: '',
            t: ''
        },
        c: 24
    },
    {
        q: [{
            a: '李白',
            t: '峨眉山月歌',
            p: '峨眉山月半轮秋'
        }, {
            a: '赵师秀',
            t: '约客',
            p: '青草池塘处处蛙'
        }],
        s: {
            a: '',
            t: ''
        },
        c: 24
    },
    {
        q: [{
            a: '岑参',
            t: '逢入京使',
            p: '故园东望路漫漫'
        }, {
            a: '杜甫',
            t: '江南逢李龟年',
            p: '落花时节又逢君'
        }],
        s: {
            a: '',
            t: ''
        },
        c: 24
    },
    {
        q: [{
            a: '赵翼',
            t: '论诗五首·其二',
            p: '江山代有才人出'
        }, {
            a: '韦应物',
            t: '滁州西涧',
            p: '野渡无人舟自横'
        }],
        s: {
            a: '',
            t: ''
        },
        c: 24
    },
    {
        q: [{
            a: '王维',
            t: '使至塞上',
            p: '大漠孤烟直'
        }, {
            a: '陆游',
            t: '游山西村',
            p: '柳暗花明又一村'
        }],
        s: {
            a: '',
            t: ''
        },
        c: 24
    },
    {
        q: [{
            a: '杜甫',
            t: '春望',
            p: '感时花溅泪'
        }, {
            a: '刘禹锡',
            t: '秋词',
            p: '我言秋日胜春朝'
        }],
        s: {
            a: '',
            t: ''
        },
        c: 24
    },
    {
        q: [{
            a: '陆游',
            t: '十一月四日风雨大作二首',
            p: '夜阑卧听风吹雨'
        }, {
            a: '崔颢',
            t: '黄鹤楼 / 登黄鹤楼',
            p: '白云千载空悠悠'
        }],
        s: {
            a: '',
            t: ''
        },
        c: 24
    },
    {
        q: [{
            a: '晏殊',
            t: '浣溪沙·一曲新词酒一杯',
            p: '似曾相识燕归来'
        }, {
            a: '张养浩',
            t: '山坡羊·潼关怀古',
            p: '山河表里潼关路'
        }],
        s: {
            a: '',
            t: ''
        },
        c: 24
    },
    {
        q: [{
            a: '刘禹锡',
            t: '酬乐天扬州初逢席上见赠',
            p: '沉舟侧畔千帆过'
        }, {
            a: '杜甫',
            t: '茅屋为秋风所破歌',
            p: '安得广厦千万间'
        }],
        s: {
            a: '',
            t: ''
        },
        c: 24
    },
    {
        q: [{
            a: '杜牧',
            t: '赤壁',
            p: '折戟沉沙铁未销'
        }, {
            a: '岑参',
            t: '白雪歌送武判官归京',
            p: '去时雪满天山路'
        }],
        s: {
            a: '',
            t: ''
        },
        c: 24
    },
    {
        q: [{
            a: '李白',
            t: '行路难·其一',
            p: '长风破浪会有时'
        }, {
            a: '文天祥',
            t: '过零丁洋',
            p: '留取丹心照汗青'
        }],
        s: {
            a: '',
            t: ''
        },
        c: 24
    },
    {
        q: [{
            a: '苏轼',
            t: '水调歌头·明月几时有',
            p: '人有悲欢离合'
        }, {
            a: '龚自珍',
            t: '己亥杂诗·其五',
            p: '化作春泥更护花'
        }],
        s: {
            a: '',
            t: ''
        },
        c: 24
    },
    {
        q: [{
            a: '韩愈',
            t: '早春呈水部张十八员外 / 初春小雨',
            p: '天街小雨润如酥'
        }, {
            a: '李商隐',
            t: '无题·相见时难别亦难',
            p: '东风无力百花残'
        }],
        s: {
            a: '',
            t: ''
        },
        c: 24
    },
    {
        q: [{
            a: '王维',
            t: '送元二使安西 / 渭城曲',
            p: '劝君更尽一杯酒'
        }, {
            a: '李白',
            t: '宣州谢脁楼饯别校书叔云',
            p: '举杯销愁愁更愁'
        }],
        s: {
            a: '',
            t: ''
        },
        c: 24
    },
    {
        q: [{
            a: '王安石',
            t: '登飞来峰',
            p: '不畏浮云遮望眼'
        }, {
            a: '温庭筠',
            t: '望江南·梳洗罢',
            p: '斜晖脉脉水悠悠'
        }],
        s: {
            a: '',
            t: ''
        },
        c: 24
    },
    {
        q: [{
            a: '范仲淹',
            t: '渔家傲·秋思',
            p: '浊酒一杯家万里'
        }, {
            a: '苏轼',
            t: '江城子·密州出猎',
            p: '会挽雕弓如满月'
        }],
        s: {
            a: '',
            t: ''
        },
        c: 24
    },
    {
        q: [{
            a: '李清照',
            t: '武陵春·春晚',
            p: '物是人非事事休'
        }, {
            a: '辛弃疾',
            t: '破阵子·为陈同甫赋壮词以寄之',
            p: '赢得生前身后名'
        }],
        s: {
            a: '',
            t: ''
        },
        c: 24
    },
    {
        q: [{
            a: '毛泽东',
            t: '卜算子·咏梅',
            p: '待到山花烂漫时'
        }, {
            a: '张养浩',
            t: '山坡羊·潼关怀古',
            p: '宫阙万间都做了土'
        }],
        s: {
            a: '',
            t: ''
        },
        c: 24
    },
    {
        q: [{
            a: '晏殊',
            t: '破阵子·春景',
            p: '池上碧苔三四点'
        }, {
            a: '苏轼',
            t: '浣溪沙·游蕲水清泉寺',
            p: '松间沙路净无泥'
        }],
        s: {
            a: '',
            t: ''
        },
        c: 24
    },
    {
        q: [{
            a: '李清照',
            t: '醉花阴·薄雾浓云愁永昼',
            p: '东篱把酒黄昏后'
        }, {
            a: '辛弃疾',
            t: '南乡子·登京口北固亭有怀',
            p: '坐断东南战未休'
        }],
        s: {
            a: '',
            t: ''
        },
        c: 24
    },
    {
        q: [{
            a: '韩愈',
            t: '左迁至蓝关示侄孙湘',
            p: '云横秦岭家何在'
        }, {
            a: '李贺',
            t: '雁门太守行',
            p: '霜重鼓寒声不起'
        }],
        s: {
            a: '',
            t: ''
        },
        c: 24
    },
    {
        q: [{
            a: '王观',
            t: '卜算子·送鲍浩然之浙东',
            p: '若到江南赶上春'
        }, {
            a: '杜甫',
            t: '登楼',
            p: '锦江春色来天地'
        }],
        s: {
            a: '',
            t: ''
        },
        c: 24
    }
]

interface PickupMatchSeed {
  index: number
  questions: PickupQuestion[]
  sand: string
  word_count: number
}

async function insert(): Promise<void> {
  const insertData: PickupMatchSeed[] = []
  let index = 1

  for (const item of one) {
    const questions: PickupQuestion[] = []

    for (const q of item.q) {
      const poetry = await PoetryService.findOneByParams({
        author: q.a,
        title: q.t,
      })
      console.info(q)
      if (!poetry) {
        throw new Error(
          `未找到诗词 (poetry not found): ${q.a}《${q.t}》. 请先导入诗词数据集 (pnpm db:insert-poetry).`
        )
      }
      questions.push({
        poetry: {
          id: poetry.id,
          author: q.a,
          title: q.t,
        },
        answer: q.p,
      })
    }

    const sandPoetry = await PoetryService.findOneByParams({
      author: item.s.a || '屈原',
      title: item.s.t || '离骚',
    })

    const sandAuthor = item.s.a || '屈原'
    const sandTitle = item.s.t || '离骚'
    if (!sandPoetry) {
      throw new Error(
        `未找到诗词 (poetry not found): ${sandAuthor}《${sandTitle}》. 请先导入诗词数据集 (pnpm db:insert-poetry).`
      )
    }

    const sandText = sandPoetry.paragraphs.join('').replace(/[，。？！：《》「」兮\s]/g, '')
    const randomText = getRandomText(sandText.split(''), 40)
    console.info(randomText)

    insertData.push({
      index: index++,
      questions,
      sand: randomText,
      word_count: item.c,
    })
  }

  for (const item of insertData) {
    console.info(item.index)
    await PickupMatch.create({
      index: item.index,
      questions: item.questions,
      sand: item.sand,
      word_count: String(item.word_count),
    })
  }
}

function getRandomText(source: string[], num: number): string {
  num = Math.min(source.length, num)
  console.info(num)
  let result = ''
  while (result.length < num) {
    const n = Math.floor(Math.random() * source.length)
    result += source[n]
  }
  return result
}

async function main(): Promise<void> {
  await connectDB()
  try {
    await PickupMatch.deleteMany({})
    await insert()
  } finally {
    await disconnectDB().catch(() => undefined)
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    const message = error instanceof Error ? error.message : String(error)
    console.error(`[pickup] failed: ${message}`)
    process.exit(1)
  })
