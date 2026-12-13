# 诗芸 · Swing Server (`swing-server`)

诗芸 App 的服务端（包名 `swing-server`）。本项目是原 Koa + Babel JavaScript 服务（原项目 `yard-server`）基于 **Hono + TypeScript + Mongoose** 的完整重写。

- 全部 62 个业务 API 注册在 Hono 路由上，路径、请求/响应结构、字段名保持兼容；
- 数据模型、业务逻辑、定时任务、Socket.IO 实时通知、爬虫与数据导入脚本全部用 TypeScript 重写；
- 隐私政策 / 用户协议 / 关于页面使用 Hono JSX 服务端渲染；
- 敏感配置（COS / SMS / 数据库等）改为环境变量注入，不再硬编码在仓库中。

## 技术栈

| 层 | 技术 |
| --- | --- |
| Web / API | Hono 4 + `@hono/node-server`（Web Standards `Request`/`Response`） |
| 静态页面 | Hono JSX（SSR，无前端框架运行时开销） |
| 语言 / 构建 | TypeScript 5.9（strict）+ tsup（ESM 打包输出至 `dist/`） |
| 数据库 | MongoDB + Mongoose 9（自增 id 通过兼容旧库的 `counters` 集合实现） |
| 实时通信 | Socket.IO 4（挂载在同端口 HTTP 服务上，兼容 Socket.IO v2 客户端） |
| 定时任务 | node-schedule |
| 图片处理 | sharp |
| 对象存储 | 腾讯云 COS |
| 短信 | 腾讯云 SMS（原生 fetch 实现，无旧 SDK 依赖） |
| 测试 | Node.js `node:test` + tsx + Hono `app.request()` |

## 快速开始

前置要求：Node.js >= 20.9、pnpm、MongoDB 7+。

```bash
pnpm install                       # 依赖安装（本仓库 .npmrc 把 store 放在工作区内）
cp .env.example .env.local         # 按需填写 MONGODB_URI / COS / SMS 等
pnpm dev                           # 开发服务器（tsx watch，默认 http://0.0.0.0:4080）
```

生产构建与运行：

```bash
pnpm build                         # tsup 编译输出 dist/server.js
pnpm start                         # NODE_ENV=production node dist/server.js
```

其他常用命令：

```bash
pnpm typecheck        # tsc --noEmit
pnpm lint             # eslint .
pnpm test             # 单元测试与 Hono 路由测试（node:test）
pnpm scheduler        # 独立运行定时任务进程
pnpm crawl:weibo      # 微博动态抓取
pnpm crawl:gushiwen   # 古诗文数据抓取
pnpm db:*             # 数据导入脚本
```

### 环境变量

完整说明见 [`.env.example`](./.env.example)，核心变量：

| 变量 | 说明 | 默认值 |
| --- | --- | --- |
| `PORT` / `HOST` | HTTP 与 Socket.IO 监听地址 | `4080` / `0.0.0.0` |
| `MONGODB_URI` | MongoDB 连接串（默认沿用旧库名 `yard`，可直接兼容旧数据） | `mongodb://localhost:27017/yard` |
| `APP_KEY` / `APP_KEY_REQUIRED` | 客户端 appkey 及是否强制校验（默认关闭以兼容；启用后 `/api/health` 与 Apple AASA 仍公开） | 见 `.env.example` |
| `REDIS_ENABLED` / `REDIS_URL` | 可选响应缓存 | `false` |
| `COS_SECRET_ID` / `COS_SECRET_KEY` | 图片上传所需 COS 凭证 | 空（上传接口返回失败） |
| `QCLOUD_SMS_APP_ID` / `QCLOUD_SMS_APP_KEY` | 短信验证码凭证 | 空（`/api/auth/code` 报错） |
| `SHOWAPI_APP_ID` / `SHOWAPI_SECRET` | 藏头诗生成 | 空（`create_poetry` 不可用） |
| `UPLOAD_DIR` / `DATA_DIR` / `RESOURCE_DIR` | 临时上传目录与数据集目录 | 系统临时目录 / `./data` / `./resource` |
| `SOCKET_ENABLED` / `SCHEDULE_ENABLED` | 实时通知 / 定时任务开关 | `true` / `false` |
| `WEIBO_COOKIE` / `WEIBO_REQUEST_DELAY_MS` | 微博爬虫登录态 Cookie（需含 `SUB=`，用于避免 `m.weibo.cn` HTTP 432 / 登录跳转）与请求间隔 | 空 / `1500` |

## 目录结构

```
server.ts                      # Node.js 入口：@hono/node-server + Socket.IO + 可选定时任务
tsup.config.ts                 # 生产构建配置（输出 dist/server.js）
src/
  app.ts                       # 纯 Hono 根应用（挂载页面与 /api 子应用，可直接 app.request 测试）
  app.test.ts                  # Hono 页面与 API 路由集成测试
  pages/                       # Hono JSX 静态页面（/、/page/about、/page/privacy、/page/agreement）
  server/
    api/                       # Hono API 子应用、请求解析、参数校验、路由执行与响应封装
      app.ts                   # 将所有领域路由原生注册到 Hono Router
      routes/<domain>.ts       # 每个领域的路由表（路径 → controller）
    controllers/<domain>.ts    # 从原 controllers 1:1 迁移的请求处理函数
    services/<domain>.ts       # 从原 services 迁移的业务逻辑
    models/                    # 全部 Mongoose 模型（集合名、字段、自增 id 与原库一致）
    socket/                    # Socket.IO 通知实现 + API 侧事件桥
    schedule/                  # 定时任务定义
    utils/                     # jsonit / md5 / 节气 / 简繁转换 / Redis / COS / ShowAPI / SMS / 日志
    data/city.json             # 省份城市数据
    data/category.ts           # 分类种子数据
scripts/                       # 数据库导入、抓取、拾句种子、诗词生成、调度进程
docs/                          # 迁移说明与迁移约定
```

## API

### 请求格式

与原服务一致：POST JSON 请求体的业务参数放在顶层 `data` 对象中，顶层还可携带
`userid`、`version`、`date`、`device` 等公共参数：

```json
{
  "appkey": "bnNslGIs4NyMHx3e",
  "userid": 1,
  "version": "1.2.0",
  "date": 1700000000000,
  "data": { "uid": 1, "pid": "5b8e..." }
}
```

响应为标准信封（与原服务一致）：

```json
{ "status": true, "message": "操作成功", "data": {} }
```

- 参数校验失败返回 HTTP 400，响应体 `params not enough`（与原 `ctx.throw(400)` 相同）；
- 未匹配路由返回 404，方法不匹配返回 405；
- 原服务中 `GET /api/poetry` 直接返回数组（无信封），重写后保持一致；
- 所有 `/api/**` 响应默认带 `Cache-Control: max-age=36000`。

### 路由一览

所有路由前缀为 `/api`，除特别说明外均为 POST。

| 领域 | 路由 |
| --- | --- |
| auth | `auth/signin`, `auth/signinWithSocial`, `auth/signup`, `auth/logout`, `auth/forget`, `auth/code`, `auth/admin`, `auth/save-user-info`, `auth/username-editable` |
| home | `home/list`, `home/createKr`, `home/createKrPre` |
| poetry | `GET poetry`, `poetry/like`, `poetry/comment`, `poetry/save_favorite`, `poetry/remove_favorite`, `poetry/favorite_list`, `poetry/favorite_poetry`, `poetry/favorite_poetry_list`, `poetry/favorite_follow_list`, `poetry/createPoetryModify`, `poetry/modifyList` |
| wiki | `wiki/meta`, `wiki/group`, `wiki/poetry`, `wiki/poetry_by_collection`, `wiki/poetry_detail`, `wiki/poetry_content`, `wiki/search`, `wiki/read-end` |
| discover | `discover/create_poetry`, `discover/pickup/match`, `discover/pickup/list`, `discover/pickup/pass` |
| mine | `mine/follow_favorite_list`, `mine/follow_favorite`, `mine/read_history_list`, `mine/user`, `mine/user-indicator`, `mine/user-summary`, `mine/province`, `mine/upload`, `mine/follow-user`, `mine/follow-list`, `mine/notify`, `mine/read-notify`, `mine/has-badge` |
| post | `post/list`, `post/detail`, `post/create`, `post/remove`, `post/upload`, `post/view`, `post/like`, `post/comment`, `post/comments` |
| chat | `chat/list`, `chat/detail`, `chat/send`, `chat/read` |
| fake | `fake/insertUser` |
| 其它 | `GET /api/apple*`（Apple App Site Association）、`GET /api/health`（探活接口） |

上传类接口（`mine/upload`、`post/upload`）使用 `multipart/form-data`：文件字段任意，
文本字段 `data` 为 JSON 字符串。

### 实时通信

`SOCKET_ENABLED=true`（默认开启）时，在同端口挂载 Socket.IO `/s/notify` 命名空间，事件与原服务一致：

- 客户端 → 服务端：`online`、`offline`（`{ uid }`）、`trigger('badge', { uid })`
- 服务端 → 客户端：`badge`（`{ mine: { notify } }`）、`chat-message-send-<cid>`

服务端已开启 `allowEIO3`，原 Socket.IO v2 客户端可直接连接，并在连接断开时自动清理在线映射。

### 定时任务

由 `src/server/schedule/index.ts` 定义：

- 每天 05:15 / 17:15 生成「五时一刻」朝 / 夕卡片
- 每周日 23:59 生成阅读排行
- 每天 12:00 / 20:00 生成热帖卡片
- 每 10 分钟抓取微博动态
- 每 11 分钟生成模拟点赞 / 评论

生产环境建议独立进程运行 `pnpm scheduler`（`SCHEDULE_ENABLED=true` 时主进程也会启动它）。

## 验证

```bash
pnpm typecheck
pnpm test
pnpm lint
pnpm build
```

本地端到端冒烟测试（使用独立测试库，不影响业务库）：

```bash
MONGODB_URI=mongodb://127.0.0.1:27017/swing_rewrite_test pnpm exec tsx .smoke/seed.ts
pnpm build && MONGODB_URI=mongodb://127.0.0.1:27017/swing_rewrite_test pnpm start
MONGODB_URI=mongodb://127.0.0.1:27017/swing_rewrite_test \
  SMOKE_BASE_URL=http://127.0.0.1:4080 pnpm exec tsx .smoke/smoke.ts
MONGODB_URI=mongodb://127.0.0.1:27017/swing_rewrite_test \
  SMOKE_BASE_URL=http://127.0.0.1:4080 pnpm exec tsx .smoke/extended.ts
```

## 迁移说明

架构差异、数据库兼容策略、依赖库替换和行为说明，详见 [`docs/migration-notes.md`](./docs/migration-notes.md)。
