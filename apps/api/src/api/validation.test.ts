import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { makeProp, types } from './validation'

describe('makeProp', () => {
  it('returns declared params', () => {
    const result = makeProp(
      { uid: 1, follow: false, name: 'abc' },
      {
        uid: types.number().isRequired(),
        follow: types.bool().isRequired(),
        name: types.string(),
      }
    )
    assert.deepEqual(result, { uid: 1, follow: false, name: 'abc' })
  })

  it('returns null when a required param is missing', () => {
    assert.equal(makeProp({}, { uid: types.number().isRequired() }), null)
  })

  it('returns null when a required param has the wrong type', () => {
    assert.equal(makeProp({ uid: '1' }, { uid: types.number().isRequired() }), null)
  })

  it('drops optional params that are missing or invalid', () => {
    assert.deepEqual(
      makeProp({ uid: 1, offset: 'nope' }, { uid: types.number(), offset: types.number() }),
      { uid: 1 }
    )
  })

  it('handles non-object payloads like the original undefined defaults', () => {
    assert.equal(makeProp(undefined, { uid: types.number().isRequired() }), null)
    assert.deepEqual(makeProp(undefined, { uid: types.number() }), {})
  })
})
