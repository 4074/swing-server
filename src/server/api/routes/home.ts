import type { RouteTable } from '../types'
import * as HomeController from '@/server/controllers/home'

/** Ported from `src/routers/home.js`. */
const routes: RouteTable = {
  'home/list': { POST: HomeController.list },
  'home/createKr': { POST: HomeController.createKr },
  'home/createKrPre': { POST: HomeController.createKrPre },
}

export default routes
