import { describe, it, expect, vi, beforeEach } from 'vitest'
import webhookHandler, { verifyGhostSignature, extractPostPayload, SIGNATURE_TOLERANCE_MS } from './ghost.post'

const mockRemoveItem = vi.fn()
const mockGetKeys = vi.fn()

let runtimeConfigValue = {
  ghostWebhookSecret: '',
  ghostUrl: 'https://ghost.example.com',
  ghostContentApiKey: 'test-key'
}

vi.mock('#imports', () => ({
  useRuntimeConfig: () => runtimeConfigValue
}))

// cache.ts は Nitro 自動インポートのグローバル useStorage を使う
vi.stubGlobal('useStorage', () => ({
  removeItem: mockRemoveItem,
  getKeys: mockGetKeys
}))

vi.mock('../../lib/ghostClient', () => ({
  createGhostClient: () => ({
    getPostsBySlugs: vi.fn()
  }),
  GhostApiError: class extends Error {}
}))

function createMockEvent(body: unknown, headers: Record<string, string> = {}) {
  return {
    node: { req: { headers, body } },
    context: {}
  } as any
}

vi.mock('h3', async () => {
  const actual = await vi.importActual('h3')
  return {
    ...actual,
    readRawBody: async (event: any) => {
      if (!event.node.req.body) return null
      return JSON.stringify(event.node.req.body)
    },
    getHeader: (event: any, name: string) => event.node.req.headers[name.toLowerCase()],
    createError: ({ statusCode, statusMessage }: { statusCode: number; statusMessage: string }) => {
      const err = new Error(statusMessage) as any
      err.statusCode = statusCode
      err.statusMessage = statusMessage
      return err
    }
  }
})

describe('verifyGhostSignature', () => {
  // 固定ベクトル: openssl で別途計算した値(実装と同じ式では作らない)
  //   署名 = HMAC-SHA256(secret, rawBody + t)
  //   printf '%s' "<rawBody><t>" | openssl dgst -sha256 -hmac "test-secret"
  const secret = 'test-secret'
  const rawBody = '{"event":"post.published","post":{"current":{"slug":"test"}}}'
  const t = 1732539451946
  const goodHash = 'cbf619601862394c8365958a793b1c8122f1905601d687f80c4842298cd3e33a'
  const bodyOnlyHash = 'af1bea6a78c964beddccd33791361c4f22d2e3c7b44bf119b2cabb08705492b2'
  const header = `sha256=${goodHash}, t=${t}`

  it('Ghost現行方式(ボディ+t)の署名を検証できる', () => {
    expect(verifyGhostSignature(rawBody, header, secret, t)).toBe(true)
  })

  it('ボディ単体の署名(旧方式)は拒否する', () => {
    expect(verifyGhostSignature(rawBody, `sha256=${bodyOnlyHash}, t=${t}`, secret, t)).toBe(false)
  })

  it('t を書き換えると拒否する', () => {
    expect(verifyGhostSignature(rawBody, `sha256=${goodHash}, t=${t + 1}`, secret, t)).toBe(false)
  })

  it('ボディを書き換えると拒否する', () => {
    expect(verifyGhostSignature(rawBody + ' ', header, secret, t)).toBe(false)
  })

  it('許容範囲ちょうど(5分)は通る', () => {
    expect(verifyGhostSignature(rawBody, header, secret, t + SIGNATURE_TOLERANCE_MS)).toBe(true)
  })

  it('5分より古いリクエストを拒否する(リプレイ対策)', () => {
    expect(verifyGhostSignature(rawBody, header, secret, t + SIGNATURE_TOLERANCE_MS + 1)).toBe(false)
  })

  it('未来すぎるリクエストを拒否する', () => {
    expect(verifyGhostSignature(rawBody, header, secret, t - SIGNATURE_TOLERANCE_MS - 1)).toBe(false)
  })

  it('t= がないヘッダーを拒否する', () => {
    expect(verifyGhostSignature(rawBody, `sha256=${goodHash}`, secret, t)).toBe(false)
  })

  it('t が数字でないヘッダーを拒否する', () => {
    expect(verifyGhostSignature(rawBody, `sha256=${goodHash}, t=abc`, secret, t)).toBe(false)
  })

  it('sha256= がないヘッダーを拒否する', () => {
    expect(verifyGhostSignature(rawBody, `t=${t}`, secret, t)).toBe(false)
  })

  it('空のヘッダーを拒否する', () => {
    expect(verifyGhostSignature('body', '', 'secret', t)).toBe(false)
  })
})

describe('extractPostPayload', () => {
  it('形式A: post.current.slug を抽出する', () => {
    const bodyObj = {
      post: {
        current: { slug: 'hello-ghost', status: 'published' },
        previous: { slug: 'hello-ghost', status: 'draft' }
      }
    }
    const result = extractPostPayload(bodyObj)
    expect(result).toEqual({ slug: 'hello-ghost', status: 'published' })
  })

  it('形式B: post.slug を直接抽出する', () => {
    const bodyObj = {
      post: { slug: 'hello-ghost', status: 'published' }
    }
    const result = extractPostPayload(bodyObj)
    expect(result).toEqual({ slug: 'hello-ghost', status: 'published' })
  })

  it('post がない場合は null を返す', () => {
    const bodyObj = { event: 'post.published' }
    const result = extractPostPayload(bodyObj)
    expect(result).toBeNull()
  })

  it('post.current と post.slug の両方がない場合は null を返す', () => {
    const bodyObj = { post: { title: 'No slug' } }
    const result = extractPostPayload(bodyObj)
    expect(result).toBeNull()
  })
})

describe('POST /api/webhook/ghost', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    runtimeConfigValue = {
      ghostWebhookSecret: '',
      ghostUrl: 'https://ghost.example.com',
      ghostContentApiKey: 'test-key'
    }
  })

  // 注意: findDropsContainingSlug はビルド時に取り込んだ data/drops の
  // 実データを見るため、このテストのslugが実データと衝突すると
  // 期待値が変わってしまう。「該当するドロップが見つからない」ケースを
  // 検証する目的なので、実データに存在しないことが明らかなslugを使う。
  it('形式Aのペイロードでキャッシュ無効化を実行する(該当号なし)', async () => {
    mockGetKeys.mockResolvedValue([])

    const event = createMockEvent({
      event: 'post.published',
      post: {
        current: { slug: 'unmatched-test-slug-a', status: 'published' },
        previous: { slug: 'unmatched-test-slug-a', status: 'draft' }
      }
    })

    const result = await webhookHandler(event)

    expect(result).toEqual({ success: true, invalidatedDrops: [] })
  })

  it('形式Bのペイロードでもキャッシュ無効化を実行する(該当号なし)', async () => {
    mockGetKeys.mockResolvedValue([])

    const event = createMockEvent({
      event: 'post.published',
      post: { slug: 'unmatched-test-slug-b', status: 'published' }
    })

    const result = await webhookHandler(event)

    expect(result).toEqual({ success: true, invalidatedDrops: [] })
  })

  it('空ボディは400を返す', async () => {
    const event = createMockEvent(null)

    await expect(webhookHandler(event)).rejects.toMatchObject({
      statusCode: 400,
      statusMessage: 'Empty request body'
    })
  })

  it('不正なJSONは400を返す', async () => {
    const event = {
      node: { req: { headers: {}, body: 'not-json' } },
      context: {}
    } as any

    await expect(webhookHandler(event)).rejects.toMatchObject({
      statusCode: 400,
      statusMessage: 'Invalid JSON body'
    })
  })

  it('postオブジェクトがない場合は400を返す', async () => {
    const event = createMockEvent({ event: 'post.published' })

    await expect(webhookHandler(event)).rejects.toMatchObject({
      statusCode: 400,
      statusMessage: 'Missing post object'
    })
  })

  it('slugがない場合は400を返す(形式Aでcurrent.slugなし)', async () => {
    const event = createMockEvent({
      event: 'post.published',
      post: {
        current: { status: 'published', title: 'No slug' }
      }
    })

    await expect(webhookHandler(event)).rejects.toMatchObject({
      statusCode: 400,
      statusMessage: 'Missing post slug'
    })
  })

  it('secretが設定されている場合、不正なシグネチャは401を返す', async () => {
    runtimeConfigValue = {
      ghostWebhookSecret: 'correct-secret',
      ghostUrl: 'https://ghost.example.com',
      ghostContentApiKey: 'test-key'
    }

    const event = createMockEvent(
      { event: 'post.published', post: { slug: 'a', status: 'published' } },
      { 'x-ghost-signature': 'wrong-signature' }
    )

    await expect(webhookHandler(event)).rejects.toMatchObject({
      statusCode: 401,
      statusMessage: 'Unauthorized'
    })
  })

  it('secretが設定されている場合、正しい署名で通過する', async () => {
    const secret = 'correct-secret'
    const body = {
      event: 'post.published',
      post: {
        current: { slug: 'a', status: 'published' }
      }
    }
    const rawBody = JSON.stringify(body)

    // ハンドラ経由のテスト: 現在時刻の t を使い、Ghost現行方式(ボディ+t)で署名する
    const { createHmac } = require('node:crypto')
    const ts = String(Date.now())
    const hash = createHmac('sha256', secret).update(rawBody + ts).digest('hex')

    runtimeConfigValue = {
      ghostWebhookSecret: secret,
      ghostUrl: 'https://ghost.example.com',
      ghostContentApiKey: 'test-key'
    }

    mockGetKeys.mockResolvedValue([])

    const event = createMockEvent(body, {
      'x-ghost-signature': `sha256=${hash}, t=${ts}`
    })

    const result = await webhookHandler(event)

    expect(result).toEqual({ success: true, invalidatedDrops: [] })
  })

  it('data/drops 内の実データに一致するslugでは該当ドロップがinvalidatedDropsに含まれる', async () => {
    mockGetKeys.mockResolvedValue([])

    // data/drops/vol-01.json の 1面 に "hello-ghost" が含まれている前提
    const event = createMockEvent({
      event: 'post.published',
      post: { slug: 'hello-ghost', status: 'published' }
    })

    const result = await webhookHandler(event)

    expect(result).toEqual({ success: true, invalidatedDrops: ['vol-01'] })
  })
  it('本番でsecret未設定なら500で閉じる(fail closed)', async () => {
    const originalNodeEnv = process.env.NODE_ENV
    process.env.NODE_ENV = 'production'
    try {
      const event = createMockEvent({
        event: 'post.published',
        post: { slug: 'hello-ghost', status: 'published' }
      })
      await expect(webhookHandler(event)).rejects.toMatchObject({
        statusCode: 500,
        statusMessage: 'Webhook secret is not configured'
      })
    } finally {
      process.env.NODE_ENV = originalNodeEnv
    }
  })

  it('本番でもsecretが設定されていれば通常通り検証する', async () => {
    const originalNodeEnv = process.env.NODE_ENV
    process.env.NODE_ENV = 'production'
    try {
      runtimeConfigValue = {
        ghostWebhookSecret: 'correct-secret',
        ghostUrl: 'https://ghost.example.com',
        ghostContentApiKey: 'test-key'
      }
      const event = createMockEvent(
        { event: 'post.published', post: { slug: 'a', status: 'published' } },
        { 'x-ghost-signature': 'wrong-signature' }
      )
      await expect(webhookHandler(event)).rejects.toMatchObject({ statusCode: 401 })
    } finally {
      process.env.NODE_ENV = originalNodeEnv
    }
  })
})
