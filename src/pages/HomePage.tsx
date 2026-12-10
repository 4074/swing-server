import type { FC } from 'hono/jsx'
import { Layout } from './Layout'

const endpoints = [
  ['POST', '/api/auth/signin', '邮箱密码登录'],
  ['POST', '/api/home/list', '首页卡片流'],
  ['GET', '/api/poetry?author=李白', '按作者取诗'],
  ['POST', '/api/wiki/poetry_detail', '诗词详情'],
  ['POST', '/api/mine/user-summary', '我的概览'],
  ['POST', '/api/post/list', '动态列表'],
  ['GET', '/api/health', '健康检查'],
] as const

export const HomePage: FC = () => (
  <Layout title="诗芸 · Swing Server">
    <main class="container">
      <section class="card">
        <h1 style="margin: 0; font-size: 28px;">诗芸 · Swing Server</h1>
        <p class="muted" style="margin-top: 8px;">
          Hono + TypeScript 重写版本 · swing-server
        </p>
        <p>
          原 Koa 服务的全部接口已迁移到 <code>/api/**</code>，响应结构与参数格式保持兼容。
          原有 <code>/api/auth/signup</code>、<code>/api/post/create</code> 等接口均可直接访问。
        </p>
      </section>

      <section class="card" style="margin-top: 20px;">
        <h2 style="margin-top: 0; font-size: 18px;">接口示例</h2>
        <pre>
          {endpoints.map(([method, path, desc]) => `${method} ${path}\n  ${desc}`).join('\n')}
        </pre>
        <p class="muted" style="margin-bottom: 0;">
          全部 62 个路由详见项目根目录 <code>README.md</code> 文档。
        </p>
      </section>

      <section class="card" style="margin-top: 20px;">
        <h2 style="margin-top: 0; font-size: 18px;">相关页面</h2>
        <ul style="margin: 0; padding-left: 20px;">
          <li>
            <a href="/page/about">关于诗芸</a>
          </li>
          <li>
            <a href="/page/privacy">隐私政策</a>
          </li>
          <li>
            <a href="/page/agreement">用户协议</a>
          </li>
        </ul>
      </section>
    </main>
  </Layout>
)
