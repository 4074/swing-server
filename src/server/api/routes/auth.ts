import type { RouteTable } from '../types'
import * as AuthController from '@/server/controllers/auth'

/** Ported from `src/routers/auth.js`. */
const routes: RouteTable = {
  'auth/signin': { POST: AuthController.signin },
  'auth/signinWithSocial': { POST: AuthController.signinWithSocial },
  'auth/signup': { POST: AuthController.signup },
  'auth/logout': { POST: AuthController.logout },
  'auth/forget': { POST: AuthController.forget },
  'auth/code': { POST: AuthController.code },
  'auth/admin': { POST: AuthController.admin },
  'auth/save-user-info': { POST: AuthController.saveUserInfo },
  'auth/username-editable': { POST: AuthController.usernameEditable },
}

export default routes
