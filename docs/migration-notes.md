# 迁移说明（Koa → Hono + TypeScript）

> 原项目：`yard-server`（Koa 2 + Babel + Mongoose 5 + Socket.IO 2 + node-schedule）
> 新项目：`swing-server`（本仓库，Hono 4 + `@hono/node-server` + TypeScript 5.9 + Mongoose 9 + Socket.IO 4）

## 1. 架构映射

| 原 Koa 结构 | 新结构 | 说明 |
| --- | --- | --- |
| `src/index.js`（app + 中间件栈 + http server） | `server.ts` + `src/app.ts` + `src/server/api/app.ts` | Hono 应用 + `@hono/node-server` + Socket.IO |
| `src/route.js` + `src/routers/*.js` | `src/server/api/routes/*.ts` + `src/server/api/app.ts` | 每个领域一张路由表，启动时原生注册到 Hono Router |
| `src/controllers/*.js` | `src/server/controllers/*.ts` | 1:1 迁移，返回响应体而不是写 `ctx.body` |
| `src/services/*.js` | `src/server/services/*.ts` | 1:1 迁移，保留导出的函数名与签名 |
| `src/models/*.js` | `src/server/models/*.ts` | 集合名、字段、默认值、自增 id 保持一致 |
| `src/middlewares/ParamsMiddleware.js` | `src/server/api/dispatch.ts` | 合并 query/body → `ctx.params`，按 `userid` 加载用户 |
| `src/middlewares/LogMiddleware.js` | `src/server/api/dispatch.ts` + `utils/logger.ts` | 请求日志仍写入 `log` 集合（含 duration，`/api/health` 豁免） |
| `src/middlewares/ProperMiddleware.js`（prop-types） | `src/server/api/validation.ts` | `makeProp` + `types`，语义与原校验一致 |
| `src/utils/*.js` | `src/server/utils/*.ts` | jsonit、md5、节气、简繁转换、Redis、COS 等 |
| `src/socket/*` | `src/server/socket/*` | Socket.IO 4，命名空间 `/s/notify` 与事件名不变 |
| `src/schedule.js` | `src/server/schedule/index.ts` + `scripts/scheduler.ts` | 任务时间表完全一致 |
| `src/pages/index.js`（隐私/协议/关于 HTML） | `src/pages/{HomePage,AboutPage,PrivacyPage,AgreementPage}.tsx` | 迁移为 Hono JSX 页面，URL 不变 |
| `src/tools/**`、`src/crawlers/**` | `scripts/**`（tsx 执行） | 数据导入、拾句种子、诗词生成、微博/古诗文抓取 |
| `resource/city/city.json` | `src/server/data/city.json` | `/api/mine/province` 数据源 |
| `resource/category.js` | `src/server/data/category.ts` | 分类种子数据 |
| Babel `build/` 产物 | `tsup` → `dist/server.js` | 单文件 ESM 产物，`node dist/server.js` 直接启动 |

## 2. 数据库兼容性

- **集合名、字段名、默认值**全部保持不变，可直接复用旧数据库。
- **自增 id**：原 `mongoose-auto-increment`（已停止维护）替换为自研插件
  `src/server/models/auto-increment.ts`，仍使用 `counters` 集合、`{ _id: <模型名>, seq }`
  文档结构，计数键与旧插件一致，因此旧库中已有 id 序列可继续递增。
  - 原 `Publisher` 模型误用了 `User` 计数键（复制粘贴 bug），重写后保留该计数键以
    避免与旧数据 id 冲突。
  - `insertMany` 与 `findOneAndUpdate` 不会触发自增（与旧插件行为一致）。
- **索引**：`unique`/`index` 保留；启动时 `autoIndex: true`（生产可关闭）。
- **Mongoose 5 → 9 API 变更**已处理：`count()` → `countDocuments()`、`update()` →
  `updateMany()`、`remove()` → `deleteOne()/deleteMany()`、去除回调风格、过滤条件中的数字
  显式转换（`Number()`），否则 Mongoose 9 的类型检查/运行时行为会不一致。

## 3. 依赖替换与安全

| 旧依赖 | 新方案 | 原因 |
| --- | --- | --- |
| `koa`, `koa-router`, `koa-body`, `koa-bodyparser`, `koa-multer` | Hono 4 + `@hono/node-server` + 原生 `Request.formData()` | 框架迁移 |
| `prop-types` | `makeProp` + `types`（自研轻量校验） | 服务端不需要 React prop-types |
| `mongoose-auto-increment` | 自研兼容插件 | 停止维护，不支持 Mongoose 9 |
| `request`, `request-promise` | 原生 `fetch` | 已废弃 |
| `image-size`, `request-image-size` | `sharp` 的 metadata | 统一图片处理依赖 |
| `showapi-sdk`（依赖废弃的 `crypto`/`request` 包） | `src/server/utils/showapi.ts`（保持相同 MD5 签名算法） | 去掉废弃依赖 |
| `qcloudsms_js`（旧 SDK） | `src/server/utils/qcloudsms.ts`（保持相同签名算法） | 去掉废弃依赖 |
| `redis`（v2，实际未启用） | `ioredis`（`REDIS_ENABLED` 控制，默认关闭） | 原实现中 Redis 也是禁用状态 |
| `cos-nodejs-sdk-v5` | 保留（升级到 3.x） | 对象存储官方 SDK |
| `socket.io` 2 | `socket.io` 4 + `allowEIO3` | 安全更新；兼容旧客户端协议 |
| `chinese-lunar`, `moment`, `node-schedule`, `validator` | 保留 | 行为不变 |

安全改进：

- 原仓库硬编码的 **COS 密钥、短信密钥、数据库地址** 全部改为环境变量；
- 请求日志写入数据库前会对 `password`、`passcode`、`token`、`secret`、`code` 等字段脱敏
  （原实现会把登录密码明文写进 `log` 集合）；
- 上传临时文件名、路径清理逻辑保持原样，但临时目录改为可配置（`UPLOAD_DIR`）。

## 4. 行为差异（有意为之）

1. **appkey 校验**
   原 `src/route.js` 在比较前先把 `params.appkey` 覆盖为配置值，导致校验永远通过
   （形同虚设）。重写后默认仍保持“不强制”的兼容行为，但可通过
   `APP_KEY_REQUIRED=true` 真正启用校验；Apple AASA 接口与 `/api/health` 始终豁免。
2. **`/page/about` 的版本号**
   原实现用 `Date.getDay()`（星期几）拼“下次可修改时间”，重写为 `getDate()`（日期）。
3. **实时功能与定时任务的启动方式**
   - `pnpm dev` / `pnpm start` 默认开启 Socket.IO（`SOCKET_ENABLED=true`），设为 `false` 可关闭实时推送；
   - 定时任务默认不随 HTTP 服务启动（`SCHEDULE_ENABLED=false`），推荐独立运行 `pnpm scheduler`，
     避免多实例重复执行。
4. **请求日志**
   仍写入 `log` 集合，但会额外记录 `ip`、`method`，并对敏感字段脱敏；写入失败不影响请求。
5. **新增 `/api/health`**
   用于探活，不访问数据库。
6. **错误响应**
   4xx 保持 Koa 风格的纯文本 body（例如 `params not enough`）；5xx 返回
   `Internal Server Error` 文本并在服务端打印错误堆栈（与原 Koa 默认错误处理一致）。
7. **参数校验细节**
   原 `makeProp` 只保留「真值」参数（`false`/`0`/`''` 会被丢弃），新实现保留校验通过的
   所有声明字段（`false`、`0`、空串会被保留）。业务代码对两者的判断结果一致；如客户端依赖
   “被丢弃”的行为请告知。
8. **工具脚本入口**
   原 `package.json` 的 `babel-node src/tools/...` 脚本改为 `tsx scripts/...`，路径与命名见
   `package.json` scripts；数据集目录通过 `DATA_DIR` / `RESOURCE_DIR` 配置，仓库不再内置
   版权/体积受限的诗词数据集。
9. **上传接口**
   依赖 COS 凭证；未配置 `COS_SECRET_ID/COS_SECRET_KEY` 时上传接口返回失败而不是崩溃。
10. **`fake/insertUser`、`discover/create_poetry` 等外部依赖**
    分别依赖测试数据与 ShowAPI 服务；未配置时按原逻辑返回失败/错误信息。

11. **`GET /api/poetry` 支持 query 参数**
    原客户端在 GET 请求里也把参数放在 `data` 对象中提交；重写后的统一入口会把 GET 的 query
    合并为参数，因此 `/api/poetry?author=李白` 现在可以直接使用（`data` 仍优先）。
12. **`/page/agreement` 浏览器标题**
    原 HTML `<title>` 为「诗芸用户协议」，页面正文仍按协议内容使用「诗芸服务使用协议」
    （隐私政策中也引用该名称）；重写后 metadata title 保持原样、页面 H1 为「诗芸服务使用协议」。
13. **ShowAPI 凭证**
    原 `config.js` 内硬编码的 APP_ID/SECRET 已移除，改为环境变量
    `SHOWAPI_APP_ID` / `SHOWAPI_SECRET`，未配置时 `discover/create_poetry` 按原逻辑返回失败。

## 5. 验证方式

- `pnpm typecheck` / `pnpm lint` / `pnpm test` / `pnpm build` 全部通过；
- `.smoke/` 下提供本地端到端验证脚本（独立测试库，不会触碰业务库）：

```bash
MONGODB_URI=mongodb://127.0.0.1:27017/swing_rewrite_test   pnpm exec tsx .smoke/seed.ts        # 重置测试数据
NODE_ENV=production pnpm exec tsx server.ts &
SMOKE_BASE_URL=http://127.0.0.1:4080   MONGODB_URI=mongodb://127.0.0.1:27017/swing_rewrite_test   pnpm exec tsx .smoke/smoke.ts       # 只读接口 + 错误处理 + Socket.IO 冒烟
MONGODB_URI=mongodb://127.0.0.1:27017/swing_rewrite_test   SMOKE_BASE_URL=http://127.0.0.1:4080   pnpm exec tsx .smoke/extended.ts    # 写路径：诗词互动/动态/聊天/关注/拾句/上传失败降级
```

冒烟覆盖：62 个路由中的读接口、写路径（点赞/评论/收藏/动态/聊天/关注/卡片/拾句/资料修改）、
参数校验 400、404/405、Cache-Control、appkey 兼容模式、Socket.IO 徽标推送、未配置 COS 时上传降级。

## 6. 从旧库切换的步骤

1. 备份旧 `yard` 数据库；
2. 配置 `MONGODB_URI` 指向旧库（集合结构无需迁移，`counters` 直接复用）；
3. 配置 `APP_KEY` 与旧客户端一致；
4. 按需配置 COS / SMS / ShowAPI；
5. 启动：`pnpm build && pnpm start`；
6. 验证 `/api/health`、`POST /api/wiki/meta`、`POST /api/home/list` 等只读接口后再切流量。

## 7. 已知限制

- Socket.IO 实时能力依赖单实例内存连接表（与原实现一致）；多实例部署需要接入
  Socket.IO Redis adapter（未实现）。
- 定时任务为进程内 node-schedule（与原实现一致），多实例部署请只在一个实例开启。
- 数据集（`data/`、`resource/poetry`、`resource/gushiwen`）不随仓库提供，需自行放置后运行
  导入/抓取脚本。
- `resources/poetryCreator` 的 Python 诗词生成模型不随仓库提供。
