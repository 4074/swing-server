import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { createApp } from './app'

describe('swing-server Hono app', () => {
  const app = createApp({ requestLog: false })

  it('serves GET /api/health without touching MongoDB', async () => {
    const res = await app.request('/api/health')
    assert.equal(res.status, 200)
    assert.equal(res.headers.get('cache-control'), 'max-age=36000')
    const body = (await res.json()) as { status: boolean; data: { ok: boolean; uptime: number } }
    assert.equal(body.status, true)
    assert.equal(body.data.ok, true)
    assert.equal(typeof body.data.uptime, 'number')
  })

  it('serves GET /api/apple and /api/apple/app-site-association', async () => {
    for (const path of ['/api/apple', '/api/apple/apple-app-site-association']) {
      const res = await app.request(path)
      assert.equal(res.status, 200)
      assert.equal(res.headers.get('cache-control'), 'max-age=36000')
      const body = (await res.json()) as { appID: string; paths: string[] }
      assert.equal(body.appID, 'A7SERSCQNW.name.4074.poetry')
      assert.deepEqual(body.paths, ['/poetry/*'])
    }

    const postRes = await app.request('/api/apple', { method: 'POST' })
    assert.equal(postRes.status, 405)
    assert.equal(postRes.headers.get('allow'), 'GET')
  })

  it('serves standard Universal Links AASA at /.well-known/apple-app-site-association and /apple-app-site-association', async () => {
    for (const path of ['/.well-known/apple-app-site-association', '/apple-app-site-association']) {
      const res = await app.request(path)
      assert.equal(res.status, 200)
      assert.match(res.headers.get('content-type') ?? '', /application\/json/)
      const body = (await res.json()) as {
        applinks: { apps: string[]; details: Array<{ appID: string; paths: string[] }> }
      }
      assert.deepEqual(body.applinks.apps, [])
      assert.equal(body.applinks.details[0]?.appID, 'A7SERSCQNW.name.4074.poetry')
      assert.deepEqual(body.applinks.details[0]?.paths, [
        '/poetry/*',
        '/ul/*',
        '/qq_conn/101491799/*',
      ])
    }

    const postRes = await app.request('/.well-known/apple-app-site-association', {
      method: 'POST',
    })
    assert.equal(postRes.status, 405)
    assert.equal(postRes.headers.get('allow'), 'GET')
  })

  it('returns 404 for unknown API routes and 405 for wrong HTTP methods', async () => {
    const missing = await app.request('/api/does/not/exist', { method: 'POST' })
    assert.equal(missing.status, 404)
    assert.equal(await missing.text(), 'Not Found')
    assert.equal(missing.headers.get('cache-control'), 'max-age=36000')

    const wrongMethod = await app.request('/api/home/list', { method: 'GET' })
    assert.equal(wrongMethod.status, 405)
    assert.equal(await wrongMethod.text(), 'Method Not Allowed')
    assert.equal(wrongMethod.headers.get('allow'), 'POST')
    assert.equal(wrongMethod.headers.get('cache-control'), 'max-age=36000')
  })

  it('renders static HTML pages via Hono JSX', async () => {
    const home = await app.request('/')
    assert.equal(home.status, 200)
    assert.match(home.headers.get('content-type') ?? '', /text\/html/)
    const homeHtml = await home.text()
    assert.match(homeHtml, /<!DOCTYPE html>/i)
    assert.match(homeHtml, /swing-server/)

    const about = await app.request('/page/about?version=2.3.4')
    assert.equal(about.status, 200)
    const aboutHtml = await about.text()
    assert.match(aboutHtml, /<title>关于诗芸<\/title>/)
    assert.match(aboutHtml, /Version 2\.3\.4/)

    const privacy = await app.request('/page/privacy')
    assert.equal(privacy.status, 200)
    assert.match(await privacy.text(), /<title>诗芸隐私政策<\/title>/)

    const agreement = await app.request('/page/agreement')
    assert.equal(agreement.status, 200)
    const agreementHtml = await agreement.text()
    assert.match(agreementHtml, /<title>诗芸用户协议<\/title>/)
    assert.match(agreementHtml, /<h1>诗芸服务使用协议<\/h1>/)
  })

  it('returns 404 for unknown non-API pages', async () => {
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

    const res = await loggedApp.request('/api/health')
    assert.equal(res.status, 200)
    assert.equal(lines.length, 2)
    assert.match(lines[0], /GET.*\/api\/health/)
    assert.match(lines[1], /GET.*\/api\/health.*200/)
  })
})
