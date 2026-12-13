import assert from 'node:assert/strict'
import { afterEach, describe, it } from 'node:test'
import mongoose, { Schema, type Model } from 'mongoose'
import { defineModel } from './define'

describe('defineModel', () => {
  const MODEL_NAME = '__TestHmrModel'

  afterEach(() => {
    if (mongoose.models[MODEL_NAME]) {
      mongoose.deleteModel(MODEL_NAME)
    }
  })

  it('reuses existing model when schema paths are unchanged', () => {
    const schema1 = new Schema({ title: String })
    const schema2 = new Schema({ title: String })

    const m1 = defineModel<{ title?: string }, Model<{ title?: string }>>(MODEL_NAME, schema1)
    const m2 = defineModel<{ title?: string }, Model<{ title?: string }>>(MODEL_NAME, schema2)

    assert.strictEqual(m1, m2)
  })

  it('re-registers model when a new field is added to the schema (HMR)', () => {
    const schemaV1 = new Schema({ title: String })
    const schemaV2 = new Schema({ title: String, side: { type: String, default: 'right' } })

    const m1 = defineModel<{ title?: string }, Model<{ title?: string }>>(MODEL_NAME, schemaV1)
    assert.equal(m1.schema.path('side'), undefined)

    const m2 = defineModel<
      { title?: string; side?: string },
      Model<{ title?: string; side?: string }>
    >(MODEL_NAME, schemaV2)

    assert.notStrictEqual(m1, m2)
    assert.ok(m2.schema.path('side'))

    const doc = new m2({ title: '静夜思', side: 'left' })
    assert.equal(doc.side, 'left')
    assert.equal(doc.toObject().side, 'left')
  })

  it('refreshes model in development mode when schema instance changes (plugin/hook HMR)', () => {
    const prevEnv = process.env.NODE_ENV
    process.env.NODE_ENV = 'development'
    try {
      const schema1 = new Schema({ title: String })
      const schema2 = new Schema({ title: String })

      const m1 = defineModel<{ title?: string }, Model<{ title?: string }>>(MODEL_NAME, schema1)
      const m2 = defineModel<{ title?: string }, Model<{ title?: string }>>(MODEL_NAME, schema2)

      assert.notStrictEqual(m1, m2)
      assert.strictEqual(m2.schema, schema2)
    } finally {
      if (prevEnv === undefined) {
        delete process.env.NODE_ENV
      } else {
        process.env.NODE_ENV = prevEnv
      }
    }
  })
})
