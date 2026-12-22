# 诗芸 · Swing Server (`swing-server`)

诗芸 App 的服务端 Monorepo 仓库，包含基于 **Hono + TypeScript + Mongoose** 的移动端 API 服务端、基于 **Hono JSX** 的官网与静态页应用、基于 **Next.js + Tailwind CSS + shadcn/ui** 的管理后台，以及跨端共享的内部核心包。

## Monorepo 架构

```text
swing-server/
├── packages/
│   ├── shared/        # @swing/shared — 浏览器/服务端同构共享层（DTO 类型、枚举常量、日期/简繁工具、city.json）
│   └── core/          # @swing/core   — Node.js 服务端共享层（环境加载、配置、Mongoose 单例、全部 Models & Services、COS/Redis/SMS/日志）
├── apps/
│   ├── api/           # @swing/api    — 移动端 Hono API（62 个业务路由）、Socket.IO、定时任务
│   ├── home/          # @swing/home   — 诗芸官网与静态页（/、/page/about、/page/privacy、/page/agreement，Hono JSX）
│   └── admin/         # @swing/admin  — Next.js App Router 管理后台（Tailwind CSS + shadcn/ui），服务端直连 @swing/core
└── scripts/           # 数据库导入、拾句种子、诗词生成、爬虫与独立调度进程
```

- **官网与静态页独立部署**：`/`、`/page/about`、`/page/privacy`、`/page/agreement` 与静态图片由独立的 `apps/home` 通过 Hono JSX 服务端渲染；
- **严格前后端共享边界**：`@swing/core` 配置了 `browser` 导出守卫，配合 `apps/admin/src/lib/server-core.ts` 的 `server-only`，确保 Next.js Client Component 仅能引用同构安全的 `@swing/shared`；
- **管理端鉴权**：复用现有 `users` 集合（`role === 1` 为管理员），使用 `jose` 签发 HttpOnly Cookie Session，管理端覆盖数据概览、五时一刻排期与首页卡片、诗词勘误审核、诗词库管理、社区内容审核（动态与评论）及用户管理（不含爬虫模块）。

## 快速开始

前置要求：Node.js >= 20.9、pnpm、MongoDB 7+。

```bash
pnpm install                       # 安装全部 workspace 依赖
cp .env.example .env.local         # 填写 MONGODB_URI / ADMIN_SESSION_SECRET / COS 等

# 开发模式
pnpm dev                           # 同时启动 Hono API (:4080)、Hono Home (:3001) 与 Next.js Admin (:3000)
pnpm dev:api                       # 仅启动 Hono API
pnpm dev:home                      # 仅启动 Hono 官网与静态页
pnpm dev:admin                     # 仅启动 Next.js 管理后台
```

生产构建与运行：

```bash
pnpm build                         # 同时构建 apps/api (dist/server.js)、apps/home (dist/server.js) 与 apps/admin (.next)
pnpm start                         # 启动 Hono API (NODE_ENV=production node apps/api/dist/server.js)
pnpm start:home                    # 启动 Hono 官网与静态页 (默认端口 HOME_PORT=3001)
pnpm start:admin                   # 启动 Next.js 管理后台 (默认端口 ADMIN_PORT=3000)
```

验证与运维脚本：

```bash
pnpm typecheck                     # 全仓 TypeScript 校验（shared / core / api / admin / scripts）
pnpm lint                          # ESLint 检查
pnpm test                          # 单元测试与 Hono 路由集成测试
pnpm scheduler                     # 独立运行定时任务进程
pnpm create:kr                     # 五时一刻 CLI（自动补齐或手动定时创建）
pnpm db:*                          # 数据导入脚本
```

## 环境变量

完整说明见 [`.env.example`](./.env.example)，核心新增管理端变量：

| 变量 | 说明 | 默认值 |
| --- | --- | --- |
| `PORT` / `HOST` | Hono API 与 Socket.IO 监听地址 | `4080` / `0.0.0.0` |
| `HOME_PORT` | Hono 官网与静态页监听端口 | `3001` |
| `ADMIN_PORT` | Next.js 管理后台监听端口 | `3000` |
| `ADMIN_SESSION_SECRET` | 管理后台 Cookie Session HMAC 密钥（生产环境必填） | 开发态有默认回退 |
| `ADMIN_SESSION_MAX_AGE_DAYS` | 管理后台登录态有效期（天） | `7` |
| `MONGODB_URI` | MongoDB 连接串（API 与 Admin 共用） | `mongodb://localhost:27017/yard` |
| `COS_SECRET_ID` / `COS_SECRET_KEY` | 图片上传所需腾讯云 COS 凭证（API 与 Admin 五时一刻配图共用） | 空 |

## 迁移说明

原 Koa → Hono 的架构映射与数据库兼容说明见 [`docs/migration-notes.md`](./docs/migration-notes.md)。
