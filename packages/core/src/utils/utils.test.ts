import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import Utils from './utils'
import t2s from './t2s'

describe('Utils.jsonit', () => {
  it('returns the default success envelope', () => {
    assert.deepEqual(Utils.jsonit(), { status: true, message: '操作成功', data: null })
  })

  it('wraps raw data', () => {
    assert.deepEqual(Utils.jsonit({ id: 1 }), {
      status: true,
      message: '操作成功',
      data: { id: 1 },
    })
  })

  it('supports the failure call style', () => {
    assert.deepEqual(Utils.jsonit(false, '密码错误'), {
      status: false,
      message: '密码错误',
      data: null,
    })
  })

  it('supports the legacy jsonit(false, {message}) style', () => {
    assert.deepEqual(Utils.jsonit(true, { message: 'ok' }), {
      status: true,
      message: '操作成功',
      data: { message: 'ok' },
    })
  })
})

describe('Utils helpers', () => {
  it('hashes md5 consistently (objects are JSON-stringified)', () => {
    assert.equal(Utils.md5('abc'), '900150983cd24fb0d6963f7d28e17f72')
    assert.equal(Utils.md5({ a: 1 }), Utils.md5('{"a":1}'))
  })

  it('compares semantic-ish version strings like the original', () => {
    assert.equal(Utils.isVersionGreater('1.0.2', '1.0.1'), true)
    assert.equal(Utils.isVersionGreater('1.0.1', '1.0.1'), false)
    assert.equal(Utils.isVersionGreater('1.0', '1.0.1'), false)
    assert.equal(Utils.isVersionGreaterWithCtx({ version: '2.0' }, '1.0.2'), true)
    assert.equal(Utils.isVersionGreaterWithCtx({}, '1.0.2'), false)
  })

  it('sorts randomly but keeps every item', () => {
    const source = [1, 2, 3, 4, 5]
    const result = Utils.randomSort(source)
    assert.equal(result.length, source.length)
    assert.deepEqual([...result].sort(), [...source].sort())
  })

  it('escapes and unescapes HTML', () => {
    assert.equal(Utils.escape('<b>"a"</b>'), '&lt;b&gt;&quot;a&quot;&lt;/b&gt;')
    assert.equal(Utils.unescape('&lt;b&gt;'), '<b>')
  })

  it('computes the week start (Monday 00:00)', () => {
    const start = Utils.getWeekStartTime()
    const date = new Date(start)
    assert.equal(date.getDay(), 1)
    assert.equal(date.getHours(), 0)
    assert.equal(date.getMinutes(), 0)
  })

  it('parses Chinese "ago" timestamps', () => {
    const now = Date.now()
    const justNow = Utils.agoToTime('刚刚')
    assert.ok(now - justNow > 28_000 && now - justNow <= 31_000)
    const fiveMinutes = Utils.agoToTime('5分钟前')
    assert.ok(now - fiveMinutes > 5 * 60_000 - 2_000 && now - fiveMinutes <= 5 * 60_000)
  })

  it('returns the 24 solar terms of a year and nothing on ordinary days', () => {
    let count = 0
    for (let month = 0; month < 12; month++) {
      for (let day = 1; day <= 31; day++) {
        if (Utils.getTerm(new Date(2024, month, day))) count++
      }
    }
    assert.equal(count, 24)
    assert.equal(Utils.getTerm(new Date(2024, 0, 15)), undefined)
  })
})

describe('t2s', () => {
  it('converts traditional Chinese to simplified by default', () => {
    assert.equal(t2s('漢語詩詞'), '汉语诗词')
  })

  it('supports the reverse direction', () => {
    assert.equal(t2s('汉语诗词', false), '漢語詩詞')
  })
})
