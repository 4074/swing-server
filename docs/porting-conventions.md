# Porting conventions — swing (Koa → Next.js + TypeScript)

This document is the contract for every domain migration task. Read it fully
before writing code.

## Goal

Port the original Koa server (`/Users/wen/Documents/develop/yard-server`, read-only
reference) to the `swing` Next.js App Router project in this workspace **without changing
the public API contract**: same paths, same HTTP methods, same request payload
shape, same response envelopes, same field names and types.

## Stack

- Next.js 16 App Router, route handler `src/app/api/[...path]/route.ts`
- TypeScript 5.9 (strict), Node 24
- Mongoose 9 (models are already ported and typed — do not rewrite them)
- pnpm (local store in `.pnpm-store`; never change package manager config)

## Commands

```bash
pnpm exec tsc --noEmit          # typecheck (whole repo)
pnpm exec tsc --noEmit 2>&1 | grep -E 'src/server/(services|controllers|api/routes)/<your-domain>'
pnpm dev                        # Next dev server (http://localhost:3000)
```

Do **not** run `pnpm build`, `pnpm install`, git commands, or edit
`package.json`, `tsconfig.json`, `next.config.ts`, `.env*`, or files outside your
write scope. Another agent may be editing them concurrently.

## File layout

```
src/server/
  api/
    types.ts        # ApiContext, ApiHandler, RouteTable
    response.ts     # jsonResponse, textResponse, badRequest, ApiError
    validation.ts   # makeProp + types (PropTypes replacement)
    request.ts      # request parsing (query/body/multipart files)
    dispatch.ts     # middleware stack + routing (do not edit)
    routes/
      index.ts      # merges every domain route table (do not edit)
      <domain>.ts   # YOUR route table
  controllers/<domain>.ts   # YOUR handlers (ported from src/controllers)
  services/<domain>.ts      # YOUR services (ported from src/services)
  models/*.ts               # already ported (read-only)
  utils/*.ts                # already ported (read-only)
  socket/emitter.ts         # realtime helpers (read-only)
```

## API kernel cheat-sheet

A handler has the signature:

```ts
export async function list(ctx: ApiContext): Promise<unknown> {
  // return the JSON payload (what the original assigned to `ctx.body`)
}
```

`ApiContext` fields (mirror of the Koa ctx used by the original controllers):

| field | meaning |
| --- | --- |
| `ctx.data` | the legacy `ctx.request.params.data` payload (typed `any`) |
| `ctx.params` | merged top-level query + body params, e.g. `userid`, `version`, `date` |
| `ctx.user` | `user.getDefaultInfo()` when top-level `userid` resolves, otherwise `undefined` |
| `ctx.date` | `params.date` or `Date.now()` |
| `ctx.version` | top-level `version` string |
| `ctx.files` | uploaded files (`{ fieldName, filename, mimeType, path, size }[]`) |
| `ctx.ip` | client ip |

Validation — replaces `ctx.makeProp(...)`:

```ts
const params = makeProp(ctx.data, {
  uid: types.number().isRequired(),
  follow: types.bool().isRequired(),
  users: types.array(),
})
if (!params) throw badRequest() // HTTP 400, body "params not enough", like ctx.throw(400)
```

Required values that are missing/wrong type → `makeProp` returns `null`; the
handler throws `badRequest()` (message defaults to `params not enough`).

Response helpers:

```ts
import Utils from '@/server/utils/utils'
Utils.jsonit(data)                  // { status: true, message: '操作成功', data }
Utils.jsonit(false, err.message)    // { status: false, message: err.message, data: null }
Utils.jsonit(true, { message })     // { status: true, data: { message } }  (legacy call style)
```

Return the payload directly (`return Utils.jsonit(...)`). Do **not** build a
`Response` yourself and do not add headers — the dispatcher/jsonResponse does it.

Controllers that used `try/catch` + `ctx.body = jsonit(false, err.message)` must
keep that behaviour (return the envelope; never let business errors become 500).
Use `Utils.formatErrorMessage(error as Error)` where the original did.

## Route tables

Register exact paths (without `/api/`) and only the methods the original router
used:

```ts
import type { RouteTable } from '../types'
import * as FooController from '@/server/controllers/foo'

const routes: RouteTable = {
  'foo/list': { POST: FooController.list },
  'foo/detail': { POST: FooController.detail },
  'foo/nested/action': { POST: FooController.nestedAction },
}
export default routes
```

## Services

- Keep the original exported function names, parameter order and defaults.
- Cross-service calls use the **direct module import**, not the index:
  `import * as PoetryService from './poetry'`.
- Controllers import from the aggregated index: `import { FooService } from '@/server/services'`.
- Caching via `getCache`/`setCache` from `@/server/utils/redis` (no-op when Redis
  is disabled) and `Utils.md5(params)` keys, exactly like the original.
- Never throw for business failures that the original surfaced as
  `jsonit(false, message)`; follow the original error handling.

## Model layer (already typed, do not edit)

Models are exported from `@/server/models` as `User`, `UserFollow`,
`UserReadHistory`, `MobileCode`, `Publisher`, `Poetry`, `PoetryAction`,
`PoetryInfo`, `PoetryFavorite`, `PoetryModify`, `Author`, `AuthorLite`,
`Category`, `Collection`, `Post`, `Comment`, `Notify`, `UserNotify`,
`NotifySubscription`, `Chat`, `ChatMessage`, `NearbyUser`, `NearbyPoetry`,
`PickupMatch`, `PickupRecord`, `HomeCard`, `HomeKrPre`, `CrawlerTarget`,
`CrawlerStatus`, `Log`.

Important typing rules (Mongoose 9 is strict):

- Numeric model fields need numbers in filters: `User.findOne({ mobile: Number(mobile) })`.
  The original relied on Mongoose runtime casting; do it explicitly.
- Removed APIs: `Model.count()` → `countDocuments()`; `Model.update()` →
  `updateMany()`; `Model.remove()` → `deleteOne()` / `deleteMany()`.
- `toObject()` returns the typed raw document. Output-only fields (e.g.
  `author`, `poetry`, `partner`, resolved `target`) must be added via a local
  cast:
  `const d = doc.toObject() as unknown as FavoriteOutput; d.author = ...`.
- `doc.getDefaultInfo()` / `doc.toLite()` are typed and available on `User`
  documents; `Publisher` has `toLite()`.
- Array fields typed as `[Schema.Types.Mixed]` are typed interfaces but arrays
  (`likes`, `comments`, …) at runtime.
- Hydrated docs may be returned directly as a handler payload (Koa serialised
  them the same way).

## Modernisation rules (must not change behaviour)

- Replace `request` / `request-promise` with native `fetch` (+ `AbortSignal.timeout`).
- Replace callbacks with `async`/`await`; never mix `then`/callbacks needlessly.
- `moment` is available and should be used where the original did.
- Keep Chinese user-facing messages byte-for-byte.
- Keep the weird-but-visible behaviours unless this document says otherwise
  (e.g. raw (non-enveloped) JSON list responses of `GET /api/poetry` must stay raw).
- `sharp` is available for image processing; COS upload helper is
  `@/server/utils/cos` (`upload(name, filepath)`); delete temp files best-effort
  like the original.
- Socket notifications: `import { sendBadge, sendChatMessage } from '@/server/socket/emitter'`.
  These are no-ops when the realtime server is not running; call them exactly
  where the original controller called the socket module, without awaiting them
  (use `void sendBadge(uid)`; they never throw).

## Definition of done for a domain task

1. Every original router path in your scope is registered with the same method.
2. Every original controller function is ported 1:1 (names can stay identical).
3. Services are ported, typed, and used by the controllers.
4. `pnpm exec tsc --noEmit` reports no errors in **your** files (other agents may
   still have placeholders elsewhere).
5. You report: files changed, routes registered, intentional deviations, and any
   model/kernel change you believe is needed (do not make it yourself).

Report concisely. Never call `present`. Do not create git commits.
