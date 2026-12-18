import assert from 'node:assert/strict'
import { afterEach, describe, it, mock } from 'node:test'
import { computeKrPublishAt } from '@swing/shared'
import { HomeCard, Poetry, UserReadHistory } from '../models'
import { parseCreateKrArgs } from '../../../../scripts/create-kr'
import { createKr, createReadRank, ensureScheduledKr, list } from './home'

const SAMPLE_IMAGE_URL = 'https://example.com/kr/sample.jpg'

function makeCardDoc(card: {
  _id: string
  type: string
  publishAt: Date
  data: Record<string, unknown>
}) {
  return {
    ...card,
    toObject: () => ({
      ...card,
      data: { ...card.data },
    }),
  }
}

describe('HomeService.list', () => {
  afterEach(() => {
    mock.restoreAll()
  })

  it('filters by publishAt <= now and returns _id string and publishAt ms timestamp', async () => {
    const now = new Date('2026-12-14T10:00:00.000Z')
    const pub1 = new Date('2026-12-14T09:15:00.000Z')
    const pub2 = new Date('2026-12-13T21:15:00.000Z')

    const cards = [
      makeCardDoc({
        _id: 'card-a',
        type: 'kr',
        publishAt: pub1,
        data: {
          mode: '夕',
          title: '五时一刻·夕',
          description: '丙午年十一月初六',
          author: '李白',
          content: ['床前明月光', '疑是地上霜'],
        },
      }),
      makeCardDoc({
        _id: 'card-b',
        type: 'kr',
        publishAt: pub2,
        data: {
          mode: '朝',
          title: '五时一刻·朝',
          description: '丙午年十一月初六',
          author: '李白',
          content: ['举头望明月', '低头思故乡'],
          image: SAMPLE_IMAGE_URL,
          side: 'left',
          color: {
            background: '#EEE6D4',
            text: '#242424',
          },
        },
      }),
    ]

    let capturedFilter: Record<string, unknown> | undefined
    mock.method(HomeCard, 'find', (filter: Record<string, unknown>) => {
      capturedFilter = filter
      return {
        sort: () => ({
          limit: async () => cards,
        }),
      }
    })

    const result = await list({ now })
    assert.deepEqual(capturedFilter, { status: 1, publishAt: { $lte: now } })
    assert.equal(result.length, 2)
    assert.equal(result[0]._id, 'card-a')
    assert.equal(result[0].publishAt, pub1.getTime())
    assert.equal(result[0].data.image, undefined)
    assert.equal(result[1]._id, 'card-b')
    assert.equal(result[1].publishAt, pub2.getTime())
    assert.equal(result[1].data.image, SAMPLE_IMAGE_URL)
    assert.equal(result[1].data.side, 'left')
    assert.deepEqual(result[1].data.color, { background: '#EEE6D4', text: '#242424' })
  })

  it('supports before and after publishAt cursors bounded by now', async () => {
    const now = new Date('2026-12-14T10:00:00.000Z')
    const cursorMs = new Date('2026-12-14T00:00:00.000Z').getTime()
    const filters: Record<string, unknown>[] = []

    mock.method(HomeCard, 'find', (filter: Record<string, unknown>) => {
      filters.push(filter)
      return {
        sort: () => ({
          limit: async () => [],
          then: (resolve: (val: unknown[]) => void) => resolve([]),
        }),
      }
    })

    await list({ after: cursorMs, now })
    await list({ before: cursorMs, now })

    assert.deepEqual(filters[0], {
      status: 1,
      publishAt: { $lt: new Date(cursorMs), $lte: now },
    })
    assert.deepEqual(filters[1], {
      status: 1,
      publishAt: { $gt: new Date(cursorMs), $lte: now },
    })
  })
})

describe('HomeService.createKr & create:kr CLI parsing', () => {
  afterEach(() => {
    mock.restoreAll()
  })

  it('defaults mode and dateid from UTC+8 time for auto mode', () => {
    const morning = parseCreateKrArgs([], new Date('2026-12-14T01:00:00Z'))
    assert.deepEqual(morning, { help: false, auto: true, mode: '朝', dateid: 20261214 })

    const evening = parseCreateKrArgs([], new Date('2026-12-14T10:00:00Z'))
    assert.deepEqual(evening, { help: false, auto: true, mode: '夕', dateid: 20261214 })
  })

  it('parses manual kr card arguments including future dateid, image, side, and color', () => {
    assert.deepEqual(parseCreateKrArgs(['--help']), { help: true })

    const parsed = parseCreateKrArgs([
      '--mode',
      '夕',
      '--title',
      '静夜思',
      '--author',
      '李白',
      '--content',
      '床前明月光，疑是地上霜',
      '--dateid',
      '2026-12-20',
      '--image',
      SAMPLE_IMAGE_URL,
      '--side',
      'left',
      '--color-background',
      'eee6d4',
      '--color-text',
      '242424',
    ])

    assert.equal(parsed.help, false)
    if (!parsed.help && !parsed.auto) {
      assert.deepEqual(parsed.params, {
        mode: '夕',
        title: '静夜思',
        author: '李白',
        content: ['床前明月光', '疑是地上霜'],
        dateid: 20261220,
        image: SAMPLE_IMAGE_URL,
        side: 'left',
        color: {
          background: '#EEE6D4',
          text: '#242424',
        },
      })
    }

    assert.throws(() => parseCreateKrArgs(['--mode', '午']), /mode/)
    assert.throws(() => parseCreateKrArgs(['--dateid', '20260230']), /dateid/)
    assert.throws(
      () =>
        parseCreateKrArgs([
          '-m',
          '朝',
          '-t',
          '春晓',
          '-a',
          '孟浩然',
          '-c',
          '春眠不觉晓',
          '--side',
          'center',
        ]),
      /side/
    )
    assert.throws(
      () =>
        parseCreateKrArgs([
          '-m',
          '朝',
          '-t',
          '春晓',
          '-a',
          '孟浩然',
          '-c',
          '春眠不觉晓',
          '--color-background',
          'invalid',
        ]),
      /color-background/
    )
    assert.throws(
      () =>
        parseCreateKrArgs([
          '-m',
          '朝',
          '-t',
          '春晓',
          '-a',
          '孟浩然',
          '-c',
          '春眠不觉晓',
          '--color-text',
          'invalid',
        ]),
      /color-text/
    )
  })

  it('creates a scheduled kr HomeCard with publishAt computed from dateid + mode', async () => {
    mock.method(Poetry, 'findOne', async () => ({ _id: 'poetry-123' }))

    let createdCard: Record<string, unknown> | undefined
    mock.method(HomeCard, 'create', async (payload: Record<string, unknown>) => {
      createdCard = payload
      return payload
    })

    await createKr({
      mode: '夕',
      title: '静夜思',
      author: '李白',
      content: ['床前明月光', '疑是地上霜'],
      dateid: 20261220,
      image: SAMPLE_IMAGE_URL,
      side: 'left',
      color: {
        background: '#EEE6D4',
        text: '#242424',
      },
    })

    assert.equal(createdCard?.type, 'kr')
    assert.equal(
      (createdCard?.publishAt as Date).getTime(),
      computeKrPublishAt(20261220, '夕').getTime()
    )
    const data = createdCard?.data as Record<string, unknown>
    assert.equal(data.id, 'poetry-123')
    assert.equal(data.dateid, 20261220)
    assert.equal(data.poetryTitle, '静夜思')
    assert.equal(data.mode, '夕')
    assert.equal(data.title, '五时一刻·夕')
    assert.equal(data.author, '李白')
    assert.deepEqual(data.content, ['床前明月光', '疑是地上霜'])
    assert.equal(data.image, SAMPLE_IMAGE_URL)
    assert.equal(data.side, 'left')
    assert.deepEqual(data.color, { background: '#EEE6D4', text: '#242424' })
  })

  it('ensureScheduledKr reuses an already-scheduled HomeCard for the same (mode, dateid)', async () => {
    const existing = { _id: 'existing-kr', type: 'kr', data: { mode: '朝', dateid: 20261220 } }
    mock.method(HomeCard, 'findOne', async () => existing)

    let created = false
    mock.method(HomeCard, 'create', async () => {
      created = true
      return {}
    })

    const res = await ensureScheduledKr('朝', 20261220)
    assert.equal(res, existing)
    assert.equal(created, false)
  })
})

describe('HomeService.createReadRank', () => {
  afterEach(() => {
    mock.restoreAll()
  })

  it('skips creating a HomeCard when there is no read history', async () => {
    const queryChain = {
      where: () => queryChain,
      lte: () => queryChain,
      gte: async () => [],
    }
    mock.method(
      UserReadHistory,
      'find',
      () => queryChain as unknown as ReturnType<typeof UserReadHistory.find>
    )

    let createCalled = false
    mock.method(HomeCard, 'create', async () => {
      createCalled = true
      return {}
    })

    const res = await createReadRank()
    assert.equal(res, undefined)
    assert.equal(createCalled, false)
  })
})
