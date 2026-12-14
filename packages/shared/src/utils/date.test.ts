import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  computeKrPublishAt,
  formatDateId,
  formatDateTime,
  getTodayDateId,
  parseDateId,
} from './date'

describe('@swing/shared date utils', () => {
  it('formats and parses YYYYMMDD dateids accurately', () => {
    assert.equal(formatDateId(20261214), '2026-12-14')
    assert.equal(parseDateId('2026-12-14'), 20261214)
    assert.equal(parseDateId('2026/02/28'), 20260228)
    assert.equal(parseDateId('2026-02-30'), null)
    assert.equal(parseDateId('invalid'), null)
  })

  it('computes UTC+8 dateid and formatted timestamps', () => {
    const sample = new Date('2026-12-13T17:30:00.000Z') // 2026-12-14 01:30 UTC+8
    assert.equal(getTodayDateId(8, sample), 20261214)
    assert.equal(formatDateTime(sample, 8), '2026-12-14 01:30')
    assert.equal(formatDateTime(null), '—')
  })

  it('computes UTC+8 05:15 (朝) and 17:15 (夕) publishAt dates from dateid', () => {
    const morning = computeKrPublishAt(20261214, '朝')
    assert.equal(formatDateTime(morning, 8), '2026-12-14 05:15')

    const evening = computeKrPublishAt(20261214, '夕')
    assert.equal(formatDateTime(evening, 8), '2026-12-14 17:15')
  })
})
