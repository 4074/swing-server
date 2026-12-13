import { NotifyService, UserService } from '@/server/services'
import Utils from '@/server/utils/utils'
import { badRequest } from '@/server/api/response'
import { makeProp, types } from '@/server/api/validation'
import type { ApiContext } from '@/server/api/types'

export async function signin(ctx: ApiContext) {
  const params = makeProp(ctx.data, {
    email: types.string().isRequired(),
    password: types.string().isRequired(),
  })
  if (!params) throw badRequest()

  try {
    const data = await UserService.login(params)
    // Fire-and-forget in the original controller as well.
    void NotifyService.createFollowNotifySubscription(data.id).catch((error: unknown) => {
      console.error('[auth] createFollowNotifySubscription failed:', error)
    })
    return Utils.jsonit(data)
  } catch (error) {
    console.error(error)
    return Utils.jsonit(false, Utils.formatErrorMessage(error as Error))
  }
}

export async function signinWithSocial(ctx: ApiContext) {
  const params = makeProp(ctx.data, {
    type: types.string().isRequired(),
    data: types.object().isRequired(),
  })
  if (!params) throw badRequest()

  try {
    const user = await UserService.loginWithSocial(params.type, params.data)
    if (user?.id) {
      void NotifyService.createFollowNotifySubscription(user.id).catch((error: unknown) => {
        console.error('[auth] createFollowNotifySubscription failed:', error)
      })
    }
    return Utils.jsonit(user)
  } catch (error) {
    console.error(error)
    return Utils.jsonit(false, Utils.formatErrorMessage(error as Error))
  }
}

export async function code(ctx: ApiContext) {
  const params = makeProp(ctx.data, {
    mobile: types.string().isRequired(),
  })
  if (!params) throw badRequest()

  try {
    const data = await UserService.sendCode(params.mobile)
    return Utils.jsonit(data)
  } catch (error) {
    return Utils.jsonit(false, Utils.formatErrorMessage(error as Error))
  }
}

export async function signup(ctx: ApiContext) {
  const params = makeProp(ctx.data, {
    mobile: types.string().isRequired(),
    code: types.string().isRequired(),
  })
  if (!params) throw badRequest()

  try {
    const data = await UserService.signup(params)
    return Utils.jsonit(data)
  } catch (error) {
    return Utils.jsonit(false, Utils.formatErrorMessage(error as Error))
  }
}

export async function logout(ctx: ApiContext) {
  const params = makeProp(ctx.data, {
    uid: types.string().isRequired(),
  })
  if (!params) throw badRequest()

  return Utils.jsonit(true)
}

export async function admin() {
  const admin = await UserService.findAdmin()
  return Utils.jsonit(admin)
}

export async function forget(ctx: ApiContext) {
  const params = makeProp(ctx.data, {
    email: types.string().isRequired(),
  })
  if (!params) throw badRequest()

  // Sending the reset email was never implemented in the original service.
  return Utils.jsonit(true)
}

export async function usernameEditable(ctx: ApiContext) {
  const user = ctx.user
  let editable = true
  let message = ''

  if (user) {
    const second = 30 * 24 * 3600 * 1000
    if (user.usernameUpdateAt) {
      const editableDate = new Date(user.usernameUpdateAt + second)
      if (new Date() < editableDate) {
        editable = false
        // NOTE: original used `getDay()` (weekday) here — fixed to `getDate()`.
        message = `下次可修改时间为${editableDate.getMonth() + 1}月${editableDate.getDate()}日`
      }
    }
    return Utils.jsonit({ editable, message })
  }

  return Utils.jsonit({ editable: false, message: 'no user' })
}

export async function saveUserInfo(ctx: ApiContext) {
  const params = makeProp(ctx.data, {
    id: types.number().isRequired(),
    key: types.string().isRequired(),
    old: types.string(),
    value: types.string().isRequired(),
  })
  if (!params) throw badRequest()

  try {
    const user = await UserService.saveUserInfo(
      params.id,
      params.key,
      params.value,
      params.old
    )
    return Utils.jsonit({ user })
  } catch (error) {
    return Utils.jsonit(false, Utils.formatErrorMessage(error as Error))
  }
}
