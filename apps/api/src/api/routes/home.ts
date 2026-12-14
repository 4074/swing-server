import type { RouteTable } from '../types'
import * as HomeController from '@/controllers/home'

/** Home feed and card routes. */
const routes: RouteTable = {
  'home/list': { POST: HomeController.list },
  'home/createKr': { POST: HomeController.createKr },
}

export default routes
