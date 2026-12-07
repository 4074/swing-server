import type { RouteTable } from '../types'
import * as PoetryController from '@/server/controllers/poetry'

/** Ported from `src/routers/poetry.js`. */
const routes: RouteTable = {
  poetry: { GET: PoetryController.list },
  'poetry/like': { POST: PoetryController.like },
  'poetry/comment': { POST: PoetryController.comment },
  'poetry/save_favorite': { POST: PoetryController.saveFavorite },
  'poetry/remove_favorite': { POST: PoetryController.removeFavorite },
  'poetry/favorite_list': { POST: PoetryController.favoriteList },
  'poetry/favorite_poetry': { POST: PoetryController.favoritePoetry },
  'poetry/favorite_poetry_list': { POST: PoetryController.favoritePoetryList },
  'poetry/favorite_follow_list': { POST: PoetryController.favoriteFollowList },
  'poetry/createPoetryModify': { POST: PoetryController.createPoetryModify },
  'poetry/modifyList': { POST: PoetryController.modifyList },
}

export default routes
