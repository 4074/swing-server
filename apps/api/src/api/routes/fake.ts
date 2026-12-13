import type { RouteTable } from '../types'
import * as FakeController from '@/controllers/fake'

/** Ported from `src/routers/fake.js`. */
const routes: RouteTable = {
  'fake/insertUser': { POST: FakeController.insertUser },
}

export default routes
