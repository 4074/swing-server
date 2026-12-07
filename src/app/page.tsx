import Link from 'next/link'

const endpoints = [
  ['POST', '/api/auth/signin', '邮箱密码登录'],
  ['POST', '/api/home/list', '首页卡片流'],
  ['GET', '/api/poetry?author=李白', '按作者取诗'],
  ['POST', '/api/wiki/poetry_detail', '诗词详情'],
  ['POST', '/api/mine/user-summary', '我的概览'],
  ['POST', '/api/post/list', '动态列表'],
  ['GET', '/api/health', '健康检查'],
]

export default function HomePage() {
  return (
    <main className="container">
      <section className="card">
        <h1 style={{ margin: 0, fontSize: 28 }}>诗芸 · Swing Server</h1>
        <p className="muted" style={{ marginTop: 8 }}>
          Next.js + TypeScript 重写版本 · App Router API
        </p>
        <p>
          原 Koa 服务的全部接口已迁移到 <code>/api/**</code>，响应结构与参数格式保持兼容。
          原有 <code>/api/auth/signup</code>、<code>/api/post/create</code> 等接口均可直接访问。
        </p>
      </section>

      <section className="card" style={{ marginTop: 20 }}>
        <h2 style={{ marginTop: 0, fontSize: 18 }}>接口示例</h2>
        <pre>{endpoints.map(([method, path, desc]) => `${method} ${path}\n  ${desc}`).join('\n')}</pre>
        <p className="muted" style={{ marginBottom: 0 }}>
          全部接口：{' '}
          <a href="https://github.com" rel="noreferrer">
            README
          </a>{' '}
          中列出的 62 个路由，详见项目根目录文档。
        </p>
      </section>

      <section className="card" style={{ marginTop: 20 }}>
        <h2 style={{ marginTop: 0, fontSize: 18 }}>相关页面</h2>
        <ul style={{ margin: 0, paddingLeft: 20 }}>
          <li>
            <Link href="/page/about">关于诗芸</Link>
          </li>
          <li>
            <Link href="/page/privacy">隐私政策</Link>
          </li>
          <li>
            <Link href="/page/agreement">用户协议</Link>
          </li>
        </ul>
      </section>
    </main>
  )
}
