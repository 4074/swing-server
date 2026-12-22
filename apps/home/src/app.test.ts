import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { createApp } from './app'

describe('@swing/home Hono app', () => {
  const app = createApp({ requestLog: false })

  it('serves GET /health', async () => {
    const res = await app.request('/health')
    assert.equal(res.status, 200)
    assert.deepEqual(await res.json(), { ok: true })
  })

  it('renders static HTML pages via Hono JSX', async () => {
    const home = await app.request('/')
    assert.equal(home.status, 200)
    assert.match(home.headers.get('content-type') ?? '', /text\/html/)
    const homeHtml = await home.text()
    assert.match(homeHtml, /<!DOCTYPE html>/i)
    assert.match(homeHtml, /<title>诗芸 — 中国古典诗词阅读与交流社区<\/title>/)
    assert.match(homeHtml, /https:\/\/apps\.apple\.com\/cn\/app\/%E8%AF%97%E8%8A%B8\/id1424887123/)
    assert.match(homeHtml, /prefers-color-scheme:\s*dark/)
    assert.doesNotMatch(homeHtml, /swing-server|Hono|Koa|\/api\/auth\/signin/)

    const about = await app.request('/page/about?version=2.3.4')
    assert.equal(about.status, 200)
    const aboutHtml = await about.text()
    assert.match(aboutHtml, /<title>关于诗芸<\/title>/)
    assert.match(aboutHtml, /Version 2\.3\.4/)
    assert.match(aboutHtml, /--background:\s*#ffffff/)

    const privacy = await app.request('/page/privacy')
    assert.equal(privacy.status, 200)
    assert.match(await privacy.text(), /<title>诗芸隐私政策<\/title>/)

    const agreement = await app.request('/page/agreement')
    assert.equal(agreement.status, 200)
    const agreementHtml = await agreement.text()
    assert.match(agreementHtml, /<title>诗芸用户协议<\/title>/)
    assert.match(agreementHtml, /<h1>诗芸服务使用协议<\/h1>/)
  })

  it('serves static landing page images and rejects invalid paths', async () => {
    const iconRes = await app.request('/images/icon.png')
    assert.equal(iconRes.status, 200)
    assert.equal(iconRes.headers.get('content-type'), 'image/png')
    assert.ok((await iconRes.arrayBuffer()).byteLength > 0)

    const shotRes = await app.request('/images/home.webp')
    assert.equal(shotRes.status, 200)
    assert.equal(shotRes.headers.get('content-type'), 'image/webp')
    assert.ok((await shotRes.arrayBuffer()).byteLength > 0)

    const faviconRes = await app.request('/favicon.ico')
    assert.equal(faviconRes.status, 200)
    assert.equal(faviconRes.headers.get('content-type'), 'image/png')

    const missingImg = await app.request('/images/does-not-exist.png')
    assert.equal(missingImg.status, 404)

    const traversal = await app.request('/images/..%2Fpackage.json')
    assert.equal(traversal.status, 404)
  })

  it('returns 404 for unknown pages', async () => {
    const res = await app.request('/nonexistent-page')
    assert.equal(res.status, 404)
    assert.equal(await res.text(), 'Not Found')
  })

  it('logs incoming and completed HTTP requests via Hono logger middleware', async () => {
    const lines: string[] = []
    const loggedApp = createApp({
      requestLog: (message, ...rest) => {
        lines.push([message, ...rest].join(' '))
      },
    })

    const res = await loggedApp.request('/health')
    assert.equal(res.status, 200)
    assert.equal(lines.length, 2)
    assert.match(lines[0], /GET.*\/health/)
    assert.match(lines[1], /GET.*\/health.*200/)
  })
})
