import assert from 'node:assert/strict'
import { afterEach, describe, it, mock } from 'node:test'
import { getNextSequence, IdentityCounter } from './auto-increment'

describe('autoIncrementPlugin / getNextSequence (identitycounters)', () => {
  afterEach(() => {
    mock.restoreAll()
  })

  it('increments existing identitycounters entry by { model, field }', async () => {
    let queriedFilter: Record<string, unknown> | undefined
    let appliedUpdate: Record<string, unknown> | undefined

    mock.method(
      IdentityCounter,
      'findOneAndUpdate',
      async (filter: Record<string, unknown>, update: Record<string, unknown>) => {
        queriedFilter = filter
        appliedUpdate = update
        return { model: 'HomeCard', field: 'id', count: 9265 }
      }
    )

    const next = await getNextSequence('HomeCard', 'id', 1, 1)
    assert.equal(next, 9265)
    assert.deepEqual(queriedFilter, { model: 'HomeCard', field: 'id' })
    assert.deepEqual(appliedUpdate, { $inc: { count: 1 } })
  })

  it('initialises missing counter to startAt - incrementBy then increments', async () => {
    let calls = 0
    let createdDoc: Record<string, unknown> | undefined

    mock.method(IdentityCounter, 'findOneAndUpdate', async () => {
      calls += 1
      return calls === 1 ? null : { model: 'FreshModel', field: 'id', count: 1 }
    })
    mock.method(IdentityCounter, 'create', async (doc: Record<string, unknown>) => {
      createdDoc = doc
      return doc
    })

    const next = await getNextSequence('FreshModel', 'id', 1, 1)
    assert.equal(next, 1)
    assert.deepEqual(createdDoc, { model: 'FreshModel', field: 'id', count: 0 })
  })
})
