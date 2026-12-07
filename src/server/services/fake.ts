import { Comment, Poetry, Post, User, type UserDoc } from '@/server/models'
import * as PostService from './post'

/** Fields of `PostService.appendCommentsInfo` used by the fake scheduler jobs. */
interface PostCommentInfo {
  id: number
  uid: number
  content: string
}

const usernames = [
  '梨花白呀',
  '俞未',
  'Wendy陆',
  '居居',
  '噗只君',
  '给我一只喵',
  '一纸',
  '佳欣酱',
  '琪阿姨',
  '兔叽眼迷离',
  '摇一瑶',
  '大师兄来了吗',
  '徐徐Danny',
  '小黑跳大',
  '隔壁班班长',
  '不想吃梨',
  '张小慢',
  '煮个栗子',
  '无言即是诗',
  '别叫我桓桓',
  '李二苟',
  '夸夸群群主',
  '奉旨划水中',
  '白狗过溪',
  '赵乐乐',
  '刻见',
  '酥明玉',
  '小乔敲桥',
  '巴啦啦小磨仙',
  '若如初见',
]

export async function insertUser() {
  const message: string[] = []
  const users: Array<Record<string, unknown>> = []
  const start = 100
  const has = await User.findOne({ id: start })
  if (has) {
    message.push('Has user for id ' + start)
  } else {
    for (let i = 0; i < usernames.length; i++) {
      const username = usernames[i]
      const hasUsername = await User.findOne({ username })
      if (hasUsername) {
        message.push('Has Username for ' + username)
        continue
      }

      users.push({
        id: i + start,
        status: 0,
        role: 0,
        level: 1,
        username,
        sex: '女',
        avatar:
          'https://poetry-1251334503.cos.ap-guangzhou.myqcloud.com/avatar/fake/' +
          (i + start) +
          '.jpg',
      })
    }

    if (users.length) {
      // The inserted docs are partial on purpose (the original relied on the
      // schema defaults), so the type cast is only to satisfy `insertMany`.
      await User.insertMany(users as unknown as UserDoc[])
      message.push('Insert users ' + users.length)
    } else {
      message.push('Has no user to insert')
    }
  }

  return message.join('\n')
}

export async function clearLikeAndComment() {
  const now = new Date().getTime()
  const yesterday = now - 3600 * 1000 * 24
  const users = await User.find({ id: { $gt: 99, $lt: 200 } })
  const posts = await Post.find({ from: 'publisher', date: { $gt: yesterday } })
  const uids = users.map((u) => u.id)

  for (const post of posts) {
    post.likes = post.likes.filter((l) => uids.indexOf(l.uid) === -1)
    const comments = (await PostService.appendCommentsInfo(
      post.comments
    )) as PostCommentInfo[]
    const cidForRemove: number[] = []
    for (const comment of comments) {
      if (uids.indexOf(comment.uid) >= 0) {
        await Comment.deleteOne({ id: comment.id })
        cidForRemove.push(comment.id)
      }
    }
    post.comments = post.comments.filter((c) => cidForRemove.indexOf(c) === -1)
    await post.save()
  }
}

export async function addLikeAndComment() {
  const now = new Date().getTime()
  const yesterday = now - 3600 * 1000 * 8
  const users = await User.find({ id: { $gt: 99, $lt: 200 } })
  const posts = await Post.find({ from: 'publisher', date: { $gt: yesterday } })

  for (const post of posts) {
    for (const user of users) {
      const num = Math.random()
      if (num < 0.02) {
        if (post.likes.filter((l) => l.uid === user.id).length === 0) {
          await PostService.addLike({
            id: post.id,
            uid: user.id,
            time: parseInt(String(now - 8 * 60 * 1000 * Math.random())),
          })
        }

        if (num < 0.006 && post.pid) {
          const comments = (await PostService.appendCommentsInfo(
            post.comments
          )) as PostCommentInfo[]
          if (comments.filter((l) => l.uid === user.id).length === 0) {
            const commentText = comments.map((c) => c.content)
            // The original crashed when the poetry disappeared; keep that.
            const poetry = await Poetry.findById(post.pid)
            const paragraphs = poetry!.paragraphs.filter((p) => commentText.indexOf(p) === -1)
            if (paragraphs.length) {
              const p = paragraphs[parseInt(String(Math.random() * paragraphs.length))]
              await PostService.addComment({
                uid: user.id,
                rid: post.id,
                content: p,
                time: parseInt(String(now - 8 * 60 * 1000 * Math.random())),
              })
            }
          }
        }
      }
    }
  }
}
