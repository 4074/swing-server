import { PoetryAction } from '@/server/models'

/** Port of the original `src/services/PoetryActionService.js`. */
export async function findOne(uid: number, pid: string, type?: string) {
  return PoetryAction.findOne({ uid, pid, type }).exec()
}

export async function like(uid: number, pid: string, like: boolean) {
  let action = await findOne(uid, pid, 'like')
  if (action) {
    action.like = like
    return await action.save()
  }

  action = new PoetryAction()
  action.uid = uid
  action.pid = pid
  action.like = like
  action.type = 'like'
  return await action.save()
}

export async function countLike(uid: number) {
  return PoetryAction.countDocuments({ uid, type: 'like', like: true })
}
