import type { RouteTable } from '../types'
import * as DiscoverController from '@/server/controllers/discover'
import * as PickupController from '@/server/controllers/pickup'

/** Ported from `src/routers/discover.js` (pickup router mounted at `/pickup`). */
const routes: RouteTable = {
  'discover/create_poetry': { POST: DiscoverController.createPoetry },
  'discover/pickup/match': { POST: PickupController.match },
  'discover/pickup/list': { POST: PickupController.list },
  'discover/pickup/pass': { POST: PickupController.pass },
}

export default routes
