import type { RouteTable } from '../types'
import * as WikiController from '@/server/controllers/wiki'

/** Ported from `src/routers/wiki.js`. */
const routes: RouteTable = {
  'wiki/meta': { POST: WikiController.meta },
  'wiki/group': { POST: WikiController.group },
  'wiki/poetry': { POST: WikiController.poetry },
  'wiki/poetry_by_collection': { POST: WikiController.poetryByCollection },
  'wiki/poetry_detail': { POST: WikiController.poetryDetail },
  'wiki/poetry_content': { POST: WikiController.poetryContent },
  'wiki/search': { POST: WikiController.search },
  'wiki/read-end': { POST: WikiController.readEnd },
}

export default routes
