import { UserReadHistory } from '@/server/models'
import * as PoetryService from './poetry'

/** Shape returned by `PoetryService.list` (the subset used for read history). */
export interface ReadHistoryPoetry {
  _id: string
  title: string
  description: string
  author: string
  dynasty: string
}

/** One read-history row, enriched with the poetry content for poetry reads. */
export interface ReadHistoryItem extends Record<string, unknown> {
  id: number
  uid: number
  cid: string
  type: string
  date: number
  duration: number
  content?: ReadHistoryPoetry | undefined
  title?: string
  description?: string
}

type PoetryListFn = (params: Record<string, unknown>) => Promise<unknown>

/**
 * Port of the original `src/services/MineService.js`.
 *
 * Reading history is written by `wiki/poetry_detail` (`addReadHistory`) and
 * read/updated by the personal-center endpoints and `wiki/read-end`.
 */
export async function findReadHistory(uid: number, type?: string): Promise<ReadHistoryItem[]> {
  const params: { uid: number; type?: string } = { uid }
  if (type) {
    params.type = type
  }
  const history = await UserReadHistory.find(params).sort({ date: -1 }).exec()
  const map: Record<string, ReadHistoryItem> = {}
  const pids: Record<string, boolean> = {}

  for (const item of history) {
    if (item.type === 'poetry') {
      pids[item.cid] = true
    }
  }

  // `PoetryService.list` returns `{ _id, title, description, author, dynasty }`
  // rows; the service may still be a placeholder, so treat it defensively.
  const poetrys = (await (PoetryService.list as unknown as PoetryListFn)({
    _id: Object.keys(pids),
  })) as ReadHistoryPoetry[]

  for (const item of history) {
    if (!map[item.cid]) {
      map[item.cid] = formatHistory({
        ...item.toObject(),
        content: poetrys.find((i) => i._id === item.cid),
      })
    }
  }

  return Object.values(map)
}

function formatHistory(source: ReadHistoryItem): ReadHistoryItem {
  if (!source.content) return source
  switch (source.type) {
    case 'poetry':
      source.title = `${source.content.title} - ${source.content.author}`
      source.description = source.content.description
      break
    default:
      break
  }
  return source
}

export async function addReadHistory(
  uid: number,
  cid: string,
  date: number,
  type = 'poetry'
) {
  const history = new UserReadHistory()
  history.uid = uid
  history.cid = cid
  history.date = date
  history.type = type

  return history.save()
}

export async function readEnd(uid: number, hid: number, duration: number) {
  const history = await UserReadHistory.findOne({ id: hid, uid }).exec()
  if (!history) {
    return null
  }
  history.duration += duration
  return history.save()
}
