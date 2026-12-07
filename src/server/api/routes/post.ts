import type { RouteTable } from '../types'
import * as PostController from '@/server/controllers/post'

/** Ported from `src/routers/post.js`. */
const routes: RouteTable = {
  'post/list': { POST: PostController.list },
  'post/detail': { POST: PostController.detail },
  'post/create': { POST: PostController.create },
  'post/remove': { POST: PostController.remove },
  'post/upload': { POST: PostController.upload },
  'post/view': { POST: PostController.view },
  'post/like': { POST: PostController.like },
  'post/comment': { POST: PostController.comment },
  'post/comments': { POST: PostController.loadComments },
}

export default routes
