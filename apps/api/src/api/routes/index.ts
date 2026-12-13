import Utils from '@swing/core/utils/utils'
import authRoutes from './auth'
import chatRoutes from './chat'
import discoverRoutes from './discover'
import fakeRoutes from './fake'
import homeRoutes from './home'
import mineRoutes from './mine'
import poetryRoutes from './poetry'
import postRoutes from './post'
import wikiRoutes from './wiki'
import type { RouteTable } from '../types'

const tables: RouteTable[] = [
  authRoutes,
  homeRoutes,
  poetryRoutes,
  wikiRoutes,
  discoverRoutes,
  mineRoutes,
  postRoutes,
  chatRoutes,
  fakeRoutes,
]

function mergeRoutes(tablesToMerge: RouteTable[]): RouteTable {
  const result: RouteTable = {}

  for (const table of tablesToMerge) {
    for (const path of Object.keys(table)) {
      if (result[path]) {
        throw new Error(`Duplicate API route registered: ${path}`)
      }
      result[path] = table[path]
    }
  }

  return result
}

/** Full API route table, keyed by path without the leading `/api/`. */
export const routes: RouteTable = {
  ...mergeRoutes(tables),
  // Operational endpoint added by the rewrite (not present in the Koa server).
  health: {
    GET: () => Utils.jsonit({ ok: true, uptime: process.uptime() }),
  },
}

export default routes
