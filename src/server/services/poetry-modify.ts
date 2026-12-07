import type { HydratedDocument, QueryFilter, Types } from 'mongoose'
import { PoetryModify, User, type UserLite } from '@/server/models'
import Utils from '@/server/utils/utils'

export type PoetryModifyDoc = HydratedDocument<PoetryModify>
export type PoetryModifyPlain = PoetryModify & { _id: Types.ObjectId }

/** Reply/rows enriched with `toLite()` author info, like the original. */
export type PoetryModifyOutput = PoetryModifyPlain & { author?: UserLite }

/** Port of the original `src/services/PoetryModifyService.js`. */
export async function list(
  params: QueryFilter<PoetryModify>,
  isPure = false
): Promise<Array<PoetryModifyDoc | PoetryModifyOutput>> {
  const list: Array<PoetryModifyDoc | PoetryModifyOutput> = []
  const source = await PoetryModify.find(params).sort({ id: -1 }).exec()

  if (isPure) {
    list.push(...source)
  } else {
    for (const item of source) {
      const d = item.toObject() as unknown as PoetryModifyOutput
      d.author = (await User.findOne({ id: d.uid }).exec())!.toLite()

      if (d.reply && d.reply.uid) {
        d.reply.author = (await User.findOne({ id: d.reply.uid }).exec())!.toLite()
      }

      list.push(d)
    }
  }

  return list
}

export async function create(params: Record<string, unknown>) {
  const props: Record<string, unknown> = {}
  Utils.writeWithModel(
    props,
    params,
    PoetryModify as unknown as { schema: { obj: Record<string, unknown> } }
  )
  return PoetryModify.create(props as unknown as Partial<PoetryModify>)
}
