import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { USER_ROLE, USER_STATUS } from '@swing/shared'
import { User } from '../models'
import Utils from '../utils/utils'
import { assertSafeAdminSelfUpdate, verifyUserPassword } from './admin'

describe('AdminService guards', () => {
  it('blocks an admin from demoting or disabling themselves', () => {
    assert.throws(
      () => assertSafeAdminSelfUpdate(1, 1, { role: USER_ROLE.USER }),
      /管理员权限/
    )
    assert.throws(
      () => assertSafeAdminSelfUpdate(1, 1, { status: USER_STATUS.DISABLED }),
      /管理员账号/
    )
  })

  it('allows safe self updates and updates on other users', () => {
    assert.doesNotThrow(() =>
      assertSafeAdminSelfUpdate(1, 1, { role: USER_ROLE.ADMIN, status: USER_STATUS.ACTIVE })
    )
    assert.doesNotThrow(() =>
      assertSafeAdminSelfUpdate(2, 1, { role: USER_ROLE.USER, status: USER_STATUS.DISABLED })
    )
  })

  it('verifies both client-md5-hashed and raw-stored passwords', () => {
    const clientUser = new User({ username: 'clientAdmin', email: 'a@b.com' })
    clientUser.password = Utils.md5('123456')
    assert.equal(verifyUserPassword(clientUser, '123456'), true)
    assert.equal(verifyUserPassword(clientUser, 'wrong'), false)

    const rawUser = new User({ username: 'rawAdmin', email: 'c@d.com' })
    rawUser.password = 'secret123'
    assert.equal(verifyUserPassword(rawUser, 'secret123'), true)
    assert.equal(verifyUserPassword(rawUser, 'wrong'), false)
  })
})
