import type { RouteTable } from '../types'
import * as MineController from '@/server/controllers/mine'

/** Ported from `src/routers/mine.js`. */
const routes: RouteTable = {
  'mine/follow_favorite_list': { POST: MineController.followFavoriteList },
  'mine/follow_favorite': { POST: MineController.followFavorite },
  'mine/read_history_list': { POST: MineController.readHistoryList },
  'mine/user': { POST: MineController.user },
  'mine/user-indicator': { POST: MineController.userIndicator },
  'mine/user-summary': { POST: MineController.userSummary },
  'mine/province': { POST: MineController.province },
  'mine/upload': { POST: MineController.upload },
  'mine/follow-user': { POST: MineController.followUser },
  'mine/follow-list': { POST: MineController.followList },
  'mine/notify': { POST: MineController.notify },
  'mine/read-notify': { POST: MineController.readNotify },
  'mine/has-badge': { POST: MineController.hasBadge },
}

export default routes
