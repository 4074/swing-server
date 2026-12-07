import { PickupMatch, PickupRecord, type PickupMatch as PickupMatchDoc } from '@/server/models'
import Utils from '@/server/utils/utils'

export interface PickupListItem {
  index: number
  got: boolean
}

export interface PickupMatchOutput extends PickupMatchDoc {
  words: string[]
  got: boolean
}

export async function list(uid?: number) {
  let result: PickupListItem[] = []

  const list = await PickupMatch.find().exec()
  let index: number | undefined = 0
  if (uid) {
    const record = await PickupRecord.findOne({ uid })
    if (record) {
      index = record.index
    }
  }

  result = list.map((item) => ({
    index: item.index,
    got: index !== undefined && item.index <= index,
  }))

  return result
}

export async function findOneByIndex(uid: number, index: number) {
  const record = await PickupRecord.findOne({ uid })
  const match = await PickupMatch.findOne({ index }).exec()
  // The original threw on a missing match as well (TypeError -> 500).
  if (!match) throw new Error('pickup match not found')

  let answer = ''

  for (const q of match.questions) {
    q.poetry.title = `${q.poetry.author}《${q.poetry.title}》`
    answer += q.answer
  }
  // `word_count` is stored as a string; the original relied on `-` coercion.
  const words = createWords(answer, match.sand, Number(match.word_count))

  const result = match.toObject() as unknown as PickupMatchOutput
  result.words = words
  result.got = record ? record.index !== undefined && record.index >= match.index : false

  return result
}

export async function passMatch(uid: number, index: number) {
  let record = await PickupRecord.findOne({ uid })
  if (!record) {
    record = new PickupRecord()
    record.uid = uid
  }
  record.records.push({
    index,
    date: new Date(),
  })
  record.index = index

  return record.save()
}

function createWords(answer: string, sand: string, count: number): string[] {
  sand = Utils.randomSort(sand.split('')).slice(0, count - answer.length).join('')
  return Utils.randomSort((answer + sand).split(''))
}
