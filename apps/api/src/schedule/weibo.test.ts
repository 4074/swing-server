import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { HttpError, type FetchOptions } from '../../../../scripts/crawlers/lib'
import { WeiboAuthError, WeiboSession, parseCookieString } from '../../../../scripts/crawlers/weibo'

function makeResponse(body: string, setCookies: string[] = []): Response {
  const headers = new Headers({ 'content-type': 'application/json' })
  for (const cookie of setCookies) {
    headers.append('set-cookie', cookie)
  }
  return new Response(body, { status: 200, headers })
}

describe('parseCookieString', () => {
  it('parses browser cookies with optional Cookie: prefix and base64 "=" padding', () => {
    const map = parseCookieString('Cookie: SUB=_2A25abc==; XSRF-TOKEN=tok123; MLOGIN=1;')
    assert.equal(map.get('SUB'), '_2A25abc==')
    assert.equal(map.get('XSRF-TOKEN'), 'tok123')
    assert.equal(map.get('MLOGIN'), '1')
  })

  it('drops cookies marked as deleted', () => {
    const map = parseCookieString('XSRF-TOKEN=old; XSRF-TOKEN=deleted; SUB=valid')
    assert.equal(map.has('XSRF-TOKEN'), false)
    assert.equal(map.get('SUB'), 'valid')
  })
})

describe('WeiboSession', () => {
  it('bootstraps /api/config, merges Set-Cookie, and sends PWA + XSRF headers', async () => {
    const calls: Array<{ url: string; headers: Record<string, string> }> = []

    const fetchImpl = async (url: string, options: FetchOptions = {}): Promise<Response> => {
      calls.push({ url, headers: options.headers ?? {} })
      if (url.includes('/api/config')) {
        return makeResponse(JSON.stringify({ data: { login: true, st: 'st_from_body' } }), [
          'WEIBOCN_FROM=1110103030; path=/; domain=.weibo.cn',
          'XSRF-TOKEN=deleted; path=/',
          'XSRF-TOKEN=xsrf_fresh; path=/',
        ])
      }
      return makeResponse(JSON.stringify({ ok: 1, data: { cards: [] } }))
    }

    const session = new WeiboSession({
      cookie: 'SUB=sub_token; SUBP=subp_token',
      requestDelayMs: 0,
      fetchImpl,
      sleepImpl: async () => undefined,
    })

    const body = await session.fetchText(
      'https://m.weibo.cn/api/container/getIndex?type=uid&value=123&containerid=100505123',
      'https://m.weibo.cn/u/123'
    )

    assert.equal(JSON.parse(body).ok, 1)
    assert.equal(calls.length, 2)
    assert.ok(calls[0].url.includes('/api/config'))

    const apiHeaders = calls[1].headers
    assert.equal(apiHeaders['MWeibo-Pwa'], '1')
    assert.equal(apiHeaders['X-Requested-With'], 'XMLHttpRequest')
    assert.equal(apiHeaders.Referer, 'https://m.weibo.cn/u/123')
    assert.equal(apiHeaders['X-XSRF-TOKEN'], 'xsrf_fresh')
    assert.ok(apiHeaders.Cookie?.includes('SUB=sub_token'))
    assert.ok(apiHeaders.Cookie?.includes('WEIBOCN_FROM=1110103030'))
    assert.ok(apiHeaders.Cookie?.includes('XSRF-TOKEN=xsrf_fresh'))
  })

  it('refreshes /api/config and retries once on transient HTTP 432', async () => {
    let apiAttempts = 0
    let configCalls = 0
    const sleeps: number[] = []

    const fetchImpl = async (url: string): Promise<Response> => {
      if (url.includes('/api/config')) {
        configCalls++
        return makeResponse(JSON.stringify({ data: { login: true, st: `st_${configCalls}` } }), [
          `XSRF-TOKEN=xsrf_${configCalls}; path=/`,
        ])
      }
      apiAttempts++
      if (apiAttempts === 1) {
        throw new HttpError(url, 432, '')
      }
      return makeResponse(JSON.stringify({ ok: 1, data: { userInfo: { screen_name: 'test' } } }))
    }

    const session = new WeiboSession({
      cookie: 'SUB=sub_token',
      requestDelayMs: 0,
      fetchImpl,
      sleepImpl: async (ms) => {
        sleeps.push(ms)
      },
    })

    const body = await session.fetchText('https://m.weibo.cn/api/container/getIndex?value=1')
    assert.equal(JSON.parse(body).ok, 1)
    assert.equal(apiAttempts, 2)
    assert.equal(configCalls, 2)
    assert.deepEqual(sleeps, [2000])
  })

  it('throws WeiboAuthError when HTTP 432 persists after retry', async () => {
    const fetchImpl = async (url: string): Promise<Response> => {
      if (url.includes('/api/config')) {
        return makeResponse(JSON.stringify({ data: { login: false, st: 'abc' } }))
      }
      throw new HttpError(url, 432, '')
    }

    const session = new WeiboSession({
      cookie: '',
      requestDelayMs: 0,
      fetchImpl,
      sleepImpl: async () => undefined,
    })

    await assert.rejects(
      () => session.fetchText('https://m.weibo.cn/api/container/getIndex?value=1'),
      (error: unknown) => {
        assert.ok(error instanceof WeiboAuthError)
        assert.equal(error.status, 432)
        assert.match(error.message, /WEIBO_COOKIE/)
        return true
      }
    )
  })
})
