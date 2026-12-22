import assert from 'node:assert/strict'
import { afterEach, describe, it, mock } from 'node:test'
import { config } from '../config'
import { User } from '../models'
import { loginWithSocial, sanitizeSocialUsername } from './user'

type FindOneResult = { exec: () => Promise<unknown> }

describe('UserService social login', () => {
  const originalWechatSecret = config.social.wechat.appSecret
  const originalFetch = globalThis.fetch

  afterEach(() => {
    config.social.wechat.appSecret = originalWechatSecret
    globalThis.fetch = originalFetch
    mock.restoreAll()
  })

  it('sanitizes social usernames to 2..16 chars', () => {
    const empty = sanitizeSocialUsername('   ')
    assert.ok(empty.length >= 2 && empty.length <= 16)

    const single = sanitizeSocialUsername('墨')
    assert.ok(single.startsWith('墨_'))
    assert.ok(single.length >= 2 && single.length <= 16)

    const longName = sanitizeSocialUsername('一二三四五六七八九十一二三四五六七八九十')
    assert.equal(longName.length, 16)

    assert.equal(sanitizeSocialUsername(' 李白 '), '李白')
  })

  it('rejects unsupported social login types', async () => {
    await assert.rejects(() => loginWithSocial('Unknown', {}), /不支持的登录方式/)
  })

  it('validates WeChat credentials and creates a new user on first login', async () => {
    config.social.wechat.appSecret = 'test-wechat-secret'

    const fetchedUrls: string[] = []
    globalThis.fetch = (async (input: string | URL | Request) => {
      const url = String(input)
      fetchedUrls.push(url)
      if (url.includes('sns/oauth2/access_token')) {
        return new Response(
          JSON.stringify({
            access_token: 'wx_token_123',
            openid: 'wx_openid_1',
            unionid: 'wx_unionid_1',
          }),
          { status: 200 }
        )
      }
      if (url.includes('sns/userinfo')) {
        return new Response(
          JSON.stringify({
            openid: 'wx_openid_1',
            unionid: 'wx_unionid_1',
            nickname: '苏轼',
            sex: 1,
            province: '四川',
            city: '眉山',
            headimgurl: 'http://thirdwx.qlogo.cn/avatar.jpg',
          }),
          { status: 200 }
        )
      }
      throw new Error(`Unexpected fetch: ${url}`)
    }) as typeof fetch

    mock.method(User, 'findOne', (): FindOneResult => ({ exec: async () => null }))
    let createdPayload: Record<string, unknown> | undefined
    mock.method(User, 'create', async (payload: Record<string, unknown>) => {
      createdPayload = payload
      return { id: 42, ...payload }
    })

    const user = (await loginWithSocial('Weixin', { code: 'wx_code_abc' })) as unknown as {
      id: number
      username: string
      from: string
      from_id: string
      avatar: string
      sex: string
      location: string
    }

    assert.equal(user.id, 42)
    assert.equal(createdPayload?.from, 'weixin')
    assert.equal(createdPayload?.from_id, 'wx_unionid_1')
    assert.equal(createdPayload?.username, '苏轼')
    assert.equal(createdPayload?.sex, '男')
    assert.equal(createdPayload?.location, '四川 - 眉山')
    assert.equal(createdPayload?.avatar, 'https://thirdwx.qlogo.cn/avatar.jpg')
    assert.equal(fetchedUrls.length, 2)
    assert.match(fetchedUrls[0] ?? '', /code=wx_code_abc/)
  })

  it('returns existing WeChat user without calling userinfo', async () => {
    config.social.wechat.appSecret = 'test-wechat-secret'

    let calls = 0
    globalThis.fetch = (async () => {
      calls += 1
      return new Response(
        JSON.stringify({
          access_token: 'wx_token_123',
          openid: 'wx_openid_existing',
        }),
        { status: 200 }
      )
    }) as typeof fetch

    let updatedLoginTime = false
    const existing = {
      id: 7,
      username: '杜甫',
      updateLoginLastTime: () => {
        updatedLoginTime = true
      },
    }
    mock.method(User, 'findOne', (): FindOneResult => ({ exec: async () => existing }))

    const user = await loginWithSocial('WeChat', { code: 'wx_code_existing' })
    assert.equal(user, existing)
    assert.equal(calls, 1)
    assert.equal(updatedLoginTime, true)
  })

  it('fails clearly when WeChat secret is missing or code is empty', async () => {
    config.social.wechat.appSecret = ''
    await assert.rejects(() => loginWithSocial('Weixin', { code: '' }), /微信授权参数缺失/)
    await assert.rejects(
      () => loginWithSocial('Weixin', { code: 'abc' }),
      /服务端未配置微信登录凭证/
    )
  })

  it('verifies Weibo token and creates a new user', async () => {
    globalThis.fetch = (async () => {
      return new Response(
        JSON.stringify({
          id: 987654,
          name: '李清照',
          avatar_hd: 'http://tvax1.sinaimg.cn/avatar.jpg',
          gender: 'f',
          location: '山东 济南',
        }),
        { status: 200 }
      )
    }) as typeof fetch

    mock.method(User, 'findOne', (): FindOneResult => ({ exec: async () => null }))
    let createdPayload: Record<string, unknown> | undefined
    mock.method(User, 'create', async (payload: Record<string, unknown>) => {
      createdPayload = payload
      return { id: 88, ...payload }
    })

    const user = (await loginWithSocial('Weibo', {
      userID: '987654',
      accessToken: 'wb_token_xyz',
    })) as unknown as { id: number }

    assert.equal(user.id, 88)
    assert.equal(createdPayload?.from, 'weibo')
    assert.equal(createdPayload?.from_id, '987654')
    assert.equal(createdPayload?.username, '李清照')
    assert.equal(createdPayload?.sex, '女')
    assert.equal(createdPayload?.location, '山东 - 济南')
    assert.equal(createdPayload?.avatar, 'https://tvax1.sinaimg.cn/avatar.jpg')
  })

  it('verifies QQ token and creates a new user', async () => {
    globalThis.fetch = (async () => {
      return new Response(
        JSON.stringify({
          ret: 0,
          nickname: '王维',
          figureurl_qq_2: 'http://thirdqq.qlogo.cn/qq100.jpg',
          gender: '男',
          province: '陕西',
          city: '西安',
          year: '1995',
        }),
        { status: 200 }
      )
    }) as typeof fetch

    mock.method(User, 'findOne', (): FindOneResult => ({ exec: async () => null }))
    let createdPayload: Record<string, unknown> | undefined
    mock.method(User, 'create', async (payload: Record<string, unknown>) => {
      createdPayload = payload
      return { id: 99, ...payload }
    })

    const user = (await loginWithSocial('QQ', {
      openid: 'qq_openid_123',
      access_token: 'qq_token_xyz',
    })) as unknown as { id: number }

    assert.equal(user.id, 99)
    assert.equal(createdPayload?.from, 'qq')
    assert.equal(createdPayload?.from_id, 'qq_openid_123')
    assert.equal(createdPayload?.username, '王维')
    assert.equal(createdPayload?.birthday, '1995-01-01')
    assert.equal(createdPayload?.avatar, 'https://thirdqq.qlogo.cn/qq100.jpg')
  })

  it('rejects QQ login when QQ API returns non-zero ret', async () => {
    globalThis.fetch = (async () => {
      return new Response(JSON.stringify({ ret: 100014, msg: 'invalid token' }), { status: 200 })
    }) as typeof fetch

    await assert.rejects(
      () => loginWithSocial('QQ', { openid: 'qq_1', access_token: 'bad' }),
      /invalid token/
    )
  })

  it('normalizes http avatar URLs to https when creating a User document', () => {
    const u1 = new User({
      username: '早安',
      avatar: 'http://thirdqq.qlogo.cn/g?b=oidb&k=abc',
    })
    assert.equal(u1.avatar, 'https://thirdqq.qlogo.cn/g?b=oidb&k=abc')

    const u2 = new User({
      username: '晚安',
      avatar: 'HTTP://example.com/a.png',
    })
    assert.equal(u2.avatar, 'https://example.com/a.png')

    const u3 = new User({
      username: '默认头像',
      avatar: '   ',
    })
    assert.equal(
      u3.avatar,
      'https://poetry-1251334503.cos.ap-guangzhou.myqcloud.com/avatar/default.png'
    )
  })
})
