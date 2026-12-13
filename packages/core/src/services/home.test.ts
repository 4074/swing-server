import assert from 'node:assert/strict'
import { afterEach, describe, it, mock } from 'node:test'
import { HomeCard, HomeKrPre, Poetry } from '../models'
import { parseCreateKrArgs } from '../../../../scripts/create-kr'
import { parseCreateKrPreArgs } from '../../../../scripts/create-kr-pre'
import { createKrFromPre, createKrPre, list } from './home'

const SAMPLE_IMAGE_URL = 'https://example.com/kr/sample.jpg'

function makeCardDoc(card: { id: number; type: string; data: Record<string, unknown> }) {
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

  it('returns stored kr card data without injecting a hardcoded image', async () => {
    const cards = [
      makeCardDoc({
        id: 10,
        type: 'kr',
        data: {
          id: 'p1',
          title: '五时一刻·夕',
          author: '李白',
          content: ['床前明月光'],
          image: SAMPLE_IMAGE_URL,
        },
      }),
      makeCardDoc({
        id: 8,
        type: 'kr',
        data: { id: 'p2', title: '五时一刻·朝', author: '杜甫', content: ['春望'] },
      }),
    ]

    mock.method(HomeCard, 'find', () => ({
      sort: () => ({
        limit: async () => cards,
      }),
    }))

    const result = await list()

    assert.equal(result.length, 2)
    assert.equal(result[0]?.data.image, SAMPLE_IMAGE_URL)
    assert.equal(result[1]?.data.image, undefined)
  })
})

describe('HomeService.createKrPre & create:krpre CLI parsing', () => {
  afterEach(() => {
    mock.restoreAll()
  })

  it('parses delimited content, YYYY-MM-DD dateid, and optional image URL', () => {
    const parsed = parseCreateKrPreArgs([
      '--mode',
      '夕',
      '--title',
      '静夜思',
      '--author',
      '李白',
      '--content',
      '床前明月光，疑是地上霜，举头望明月，低头思故乡',
      '--dateid',
      '2026-12-14',
      '--image',
      SAMPLE_IMAGE_URL,
    ])

    assert.equal(parsed.help, false)
    if (!parsed.help) {
      assert.deepEqual(parsed.params, {
        mode: '夕',
        title: '静夜思',
        author: '李白',
        content: ['床前明月光', '疑是地上霜', '举头望明月', '低头思故乡'],
        dateid: 20261214,
        image: SAMPLE_IMAGE_URL,
      })
    }
  })

  it('parses repeated --content flags and JSON array content', () => {
    const repeated = parseCreateKrPreArgs([
      '-m',
      '朝',
      '-t',
      '春晓',
      '-a',
      '孟浩然',
      '-c',
      '春眠不觉晓',
      '-c',
      '处处闻啼鸟',
      '-d',
      '20261215',
    ])
    assert.equal(repeated.help, false)
    if (!repeated.help) {
      assert.deepEqual(repeated.params.content, ['春眠不觉晓', '处处闻啼鸟'])
      assert.equal(repeated.params.image, undefined)
    }

    const jsonArray = parseCreateKrPreArgs([
      '--',
      '--mode',
      '夕',
      '--title',
      '静夜思',
      '--author',
      '李白',
      '--content',
      '["床前明月光","疑是地上霜"]',
      '--dateid',
      '20261215',
    ])
    assert.equal(jsonArray.help, false)
    if (!jsonArray.help) {
      assert.deepEqual(jsonArray.params.content, ['床前明月光', '疑是地上霜'])
    }
  })

  it('supports --help and rejects invalid mode or dateid', () => {
    assert.deepEqual(parseCreateKrPreArgs(['--help']), { help: true })

    assert.throws(
      () =>
        parseCreateKrPreArgs([
          '-m',
          '午',
          '-t',
          '静夜思',
          '-a',
          '李白',
          '-c',
          '床前明月光',
          '-d',
          '20261214',
        ]),
      /mode/
    )

    assert.throws(
      () =>
        parseCreateKrPreArgs([
          '-m',
          '夕',
          '-t',
          '静夜思',
          '-a',
          '李白',
          '-c',
          '床前明月光',
          '-d',
          '20260230',
        ]),
      /dateid/
    )
  })

  it('persists optional image when creating HomeKrPre', async () => {
    let createdPayload: Record<string, unknown> | undefined
    mock.method(HomeKrPre, 'create', async (payload: Record<string, unknown>) => {
      createdPayload = payload
      return { id: 1, ...payload }
    })

    await createKrPre({
      mode: '夕',
      title: '静夜思',
      author: '李白',
      content: ['床前明月光', '疑是地上霜'],
      dateid: 20261214,
      image: SAMPLE_IMAGE_URL,
    })

    assert.deepEqual(createdPayload, {
      mode: '夕',
      title: '静夜思',
      author: '李白',
      content: ['床前明月光', '疑是地上霜'],
      dateid: 20261214,
      image: SAMPLE_IMAGE_URL,
    })
  })

  it('parses and validates --side and persists side on HomeKrPre', async () => {
    const parsed = parseCreateKrPreArgs([
      '-m',
      '朝',
      '-t',
      '春晓',
      '-a',
      '孟浩然',
      '-c',
      '春眠不觉晓',
      '-d',
      '20261215',
      '--side',
      'left',
      '--color',
      'eee6d4',
    ])
    assert.equal(parsed.help, false)
    if (!parsed.help) {
      assert.equal(parsed.params.side, 'left')
      assert.equal(parsed.params.color, '#EEE6D4')
    }

    assert.throws(
      () =>
        parseCreateKrPreArgs([
          '-m',
          '朝',
          '-t',
          '春晓',
          '-a',
          '孟浩然',
          '-c',
          '春眠不觉晓',
          '-d',
          '20261215',
          '--side',
          'center',
        ]),
      /side/
    )

    assert.throws(
      () =>
        parseCreateKrPreArgs([
          '-m',
          '朝',
          '-t',
          '春晓',
          '-a',
          '孟浩然',
          '-c',
          '春眠不觉晓',
          '-d',
          '20261215',
          '--color',
          'not-a-color',
        ]),
      /color/
    )

    let createdPayload: Record<string, unknown> | undefined
    mock.method(HomeKrPre, 'create', async (payload: Record<string, unknown>) => {
      createdPayload = payload
      return { id: 2, ...payload }
    })

    await createKrPre({
      mode: '朝',
      title: '春晓',
      author: '孟浩然',
      content: ['春眠不觉晓'],
      dateid: 20261215,
      side: 'left',
      color: '#EEE6D4',
    })

    assert.equal(createdPayload?.side, 'left')
    assert.equal(createdPayload?.color, '#EEE6D4')
  })
})

describe('HomeService.createKrFromPre & create:kr CLI parsing', () => {
  afterEach(() => {
    mock.restoreAll()
  })

  it('defaults mode and dateid from UTC+8 time when omitted', () => {
    const morning = parseCreateKrArgs([], new Date('2026-12-14T01:00:00Z')) // 09:00 UTC+8
    assert.deepEqual(morning, { help: false, mode: '朝', dateid: 20261214 })

    const evening = parseCreateKrArgs([], new Date('2026-12-14T10:00:00Z')) // 18:00 UTC+8
    assert.deepEqual(evening, { help: false, mode: '夕', dateid: 20261214 })
  })

  it('parses explicit --mode, --dateid, and --help and validates inputs', () => {
    assert.deepEqual(parseCreateKrArgs(['--help']), { help: true })
    assert.deepEqual(parseCreateKrArgs(['--', '-m', '朝', '-d', '2026-12-15']), {
      help: false,
      mode: '朝',
      dateid: 20261215,
    })

    assert.throws(() => parseCreateKrArgs(['--mode', '午']), /mode/)
    assert.throws(() => parseCreateKrArgs(['--dateid', '20260230']), /dateid/)
  })

  it('creates a kr HomeCard from matching HomeKrPre including optional image', async () => {
    mock.method(HomeKrPre, 'findOne', async () => ({
      toObject: () => ({
        mode: '夕',
        title: '静夜思',
        author: '李白',
        content: ['床前明月光', '疑是地上霜'],
        dateid: 20261214,
        image: SAMPLE_IMAGE_URL,
        side: 'left',
        color: '#EEE6D4',
      }),
    }))
    mock.method(Poetry, 'findOne', async () => ({ _id: 'poetry-123' }))

    let createdCard: Record<string, unknown> | undefined
    mock.method(HomeCard, 'create', async (payload: Record<string, unknown>) => {
      createdCard = payload
      return payload
    })

    await createKrFromPre('夕', 20261214)

    assert.equal(createdCard?.type, 'kr')
    const data = createdCard?.data as Record<string, unknown>
    assert.equal(data.id, 'poetry-123')
    assert.equal(data.mode, '夕')
    assert.equal(data.title, '五时一刻·夕')
    assert.equal(data.author, '李白')
    assert.deepEqual(data.content, ['床前明月光', '疑是地上霜'])
    assert.equal(data.image, SAMPLE_IMAGE_URL)
    assert.equal(data.side, 'left')
    assert.equal(data.color, '#EEE6D4')
  })
})
