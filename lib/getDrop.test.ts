import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
  getDrop,
  loadDrop,
  listDrops,
  getLatestDrop,
  DropNotFoundError,
  type GhostClient
} from './getDrop'
import { DropValidationError } from './validateDrop'
import type { ShopData } from './shopData'
import type { GhostPost } from '../types/drop'

const sampleProducts = [
  {
    id: 'sample-tee',
    name: 'サンプルTシャツ',
    price: 4500,
    image: '/images/sample-tee.svg',
    sizes: [
      { size: 'M', stockLabel: '在庫あり', paymentLink: 'https://buy.stripe.com/REPLACE_ME' },
      { size: 'L', stockLabel: '売り切れ', paymentLink: null }
    ]
  }
]

// テストごとにまっさらなデータを用意する(ファイルシステムは使わない)
let data: ShopData

function resetData() {
  data = { drops: {}, products: sampleProducts }
}
beforeEach(resetData)

function writeDrop(id: string, content: unknown) {
  data.drops[id] = content
}

function makeGhostPost(slug: string): GhostPost {
  return {
    slug,
    title: `Title: ${slug}`,
    html: `<p>${slug}</p>`,
    published_at: '2026-08-01T00:00:00Z'
  }
}

describe('getDrop', () => {
  it('正常に記事をマージできる', async () => {
    writeDrop('2026-08', {
      id: '2026-08',
      title: 'サンプルドロップ',
      publishedAt: '2026-08-27',
      pages: {
        '1': [{ type: 'article', article: 'hello-ghost', layout: 'lead' }]
      }
    })

    const ghost: GhostClient = {
      getPostsBySlugs: vi.fn(async (slugs) => slugs.map(makeGhostPost))
    }

    const result = await getDrop('2026-08', ghost, data)

    expect(result.pages['1']).toHaveLength(1)
    expect(result.pages['1'][0]).toEqual({
      type: 'article',
      layout: 'lead',
      article: makeGhostPost('hello-ghost')
    })
  })

  it('複数記事を取得できる', async () => {
    writeDrop('2026-08', {
      id: '2026-08',
      title: 'サンプルドロップ',
      publishedAt: '2026-08-27',
      pages: {
        '1': [
          { type: 'article', article: 'post-a', layout: 'lead' },
          { type: 'article', article: 'post-b', layout: 'column' }
        ]
      }
    })

    const ghost: GhostClient = {
      getPostsBySlugs: vi.fn(async (slugs) => slugs.map(makeGhostPost))
    }

    const result = await getDrop('2026-08', ghost, data)
    expect(result.pages['1']).toHaveLength(2)
    expect(result.pages['1'].map((i) => i.article?.slug)).toEqual(['post-a', 'post-b'])
  })

  it('同じ記事が複数ページにあっても1回だけGhostへ問い合わせる', async () => {
    writeDrop('2026-08', {
      id: '2026-08',
      title: 'サンプルドロップ',
      publishedAt: '2026-08-27',
      pages: {
        '1': [{ type: 'article', article: 'interview', layout: 'lead' }],
        '8': [{ type: 'article', article: 'interview', layout: 'small' }]
      }
    })

    const getPostsBySlugs = vi.fn(async (slugs: string[]) => slugs.map(makeGhostPost))
    const ghost: GhostClient = { getPostsBySlugs }

    await getDrop('2026-08', ghost, data)

    expect(getPostsBySlugs).toHaveBeenCalledTimes(1)
    expect(getPostsBySlugs).toHaveBeenCalledWith(['interview'])
  })

  it('Ghostに存在しない記事はスキップされる', async () => {
    writeDrop('2026-08', {
      id: '2026-08',
      title: 'サンプルドロップ',
      publishedAt: '2026-08-27',
      pages: {
        '1': [
          { type: 'article', article: 'ok-post', layout: 'lead' },
          { type: 'article', article: 'deleted-post', layout: 'small' }
        ]
      }
    })

    const ghost: GhostClient = {
      getPostsBySlugs: vi.fn(async (slugs: string[]) =>
        slugs.filter((s) => s !== 'deleted-post').map(makeGhostPost)
      )
    }

    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    const result = await getDrop('2026-08', ghost, data)

    expect(result.pages['1']).toHaveLength(1)
    expect(result.pages['1'][0].article?.slug).toBe('ok-post')

    warn.mockRestore()
  })

  it('欠損記事についてconsole.warnが呼ばれる', async () => {
    writeDrop('2026-08', {
      id: '2026-08',
      title: 'サンプルドロップ',
      publishedAt: '2026-08-27',
      pages: {
        '1': [{ type: 'article', article: 'deleted-post', layout: 'lead' }]
      }
    })

    const ghost: GhostClient = {
      getPostsBySlugs: vi.fn(async () => [])
    }

    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    await getDrop('2026-08', ghost, data)

    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('article "deleted-post" not found in Ghost')
    )
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('page=1 position=0'))

    warn.mockRestore()
  })

  it('ad/indexはGhost APIへ問い合わせない', async () => {
    writeDrop('2026-08', {
      id: '2026-08',
      title: 'サンプルドロップ',
      publishedAt: '2026-08-27',
      pages: {
        '1': [
          { type: 'ad', layout: 'half-page' },
          { type: 'index' }
        ]
      }
    })

    const getPostsBySlugs = vi.fn(async () => [])
    const ghost: GhostClient = { getPostsBySlugs }

    const result = await getDrop('2026-08', ghost, data)

    // slugが一つもないので空配列で呼ばれる(記事系が0件なため)
    expect(getPostsBySlugs).toHaveBeenCalledWith([])
    expect(result.pages['1']).toEqual([
      { type: 'ad', layout: 'half-page' },
      { type: 'index' }
    ])
  })

  it('articleとad/indexが混在していても、Ghostへはarticleのslugだけ渡す', async () => {
    writeDrop('2026-08', {
      id: '2026-08',
      title: 'サンプルドロップ',
      publishedAt: '2026-08-27',
      pages: {
        '1': [
          { type: 'ad', layout: 'half-page' },
          { type: 'article', article: 'article-a', layout: 'lead' },
          { type: 'index', target: 'article-b' },
          { type: 'article', article: 'article-c', layout: 'small' }
        ]
      }
    })

    const getPostsBySlugs = vi.fn(async (slugs: string[]) => slugs.map(makeGhostPost))
    const ghost: GhostClient = { getPostsBySlugs }

    const result = await getDrop('2026-08', ghost, data)

    expect(getPostsBySlugs).toHaveBeenCalledTimes(1)
    expect(getPostsBySlugs).toHaveBeenCalledWith(['article-a', 'article-c'])

    expect(result.pages['1']).toHaveLength(4)
    expect(result.pages['1'][0]).toEqual({ type: 'ad', layout: 'half-page' })
    expect(result.pages['1'][1].article?.slug).toBe('article-a')
    expect(result.pages['1'][2]).toEqual({ type: 'index' })
    expect(result.pages['1'][3].article?.slug).toBe('article-c')
  })

  it('空Dropでも動く', async () => {
    writeDrop('2026-08', {
      id: '2026-08',
      title: 'サンプルドロップ',
      publishedAt: '2026-08-27',
      pages: {}
    })

    const ghost: GhostClient = {
      getPostsBySlugs: vi.fn(async () => [])
    }

    const result = await getDrop('2026-08', ghost, data)
    expect(result.pages).toEqual({})
  })

  it('GhostClientが空配列を返しても動く(全記事欠損)', async () => {
    writeDrop('2026-08', {
      id: '2026-08',
      title: 'サンプルドロップ',
      publishedAt: '2026-08-27',
      pages: {
        '1': [{ type: 'article', article: 'ghost-gone', layout: 'lead' }]
      }
    })

    const ghost: GhostClient = {
      getPostsBySlugs: vi.fn(async () => [])
    }

    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const result = await getDrop('2026-08', ghost, data)

    expect(result.pages['1']).toEqual([])
    warn.mockRestore()
  })

  it('loadDropのValidationErrorがそのまま伝播する', async () => {
    writeDrop('2026-08', {
      id: '2026-09', // わざとファイル名と不一致
      title: 'サンプルドロップ',
      publishedAt: '2026-08-27',
      pages: {}
    })

    const ghost: GhostClient = { getPostsBySlugs: vi.fn(async () => []) }

    await expect(getDrop('2026-08', ghost, data)).rejects.toThrow(DropValidationError)
    await expect(getDrop('2026-08', ghost, data)).rejects.toThrow(/Drop ID mismatch/)
  })

  it('順序が維持される: GhostのAPI返却順に依存しない', async () => {
    writeDrop('2026-08', {
      id: '2026-08',
      title: 'サンプルドロップ',
      publishedAt: '2026-08-27',
      pages: {
        '1': [
          { type: 'article', article: 'article-a', layout: 'lead' },
          { type: 'article', article: 'article-b', layout: 'column' }
        ]
      }
    })

    // GhostがDrop側と逆順で返してくるケースを模擬
    const ghost: GhostClient = {
      getPostsBySlugs: vi.fn(async () => [
        makeGhostPost('article-b'),
        makeGhostPost('article-a')
      ])
    }

    const result = await getDrop('2026-08', ghost, data)

    expect(result.pages['1'].map((i) => i.article?.slug)).toEqual([
      'article-a',
      'article-b'
    ])
  })
})

describe('loadDrop', () => {
  it('正常なデータを読み込める', async () => {
    writeDrop('2026-08', {
      id: '2026-08',
      title: 'サンプルドロップ',
      publishedAt: '2026-08-27',
      pages: {}
    })
    const drop = loadDrop('2026-08', data)
    expect(drop.id).toBe('2026-08')
  })
})

describe('loadDrop: ドロップ未存在', () => {
  it('存在しないdropIdを渡すとDropNotFoundErrorになる', async () => {
    const ghost: GhostClient = { getPostsBySlugs: vi.fn(async () => []) }

    await expect(getDrop('nonexistent-drop', ghost, data)).rejects.toThrow(DropNotFoundError)
  })

  it('DropValidationErrorとDropNotFoundErrorを区別できる', async () => {
    // 壊れたJSON(idファイル名不一致)のケース
    writeDrop('broken', {
      id: 'wrong-id',
      title: 'x',
      publishedAt: '2026-08-01',
      pages: {}
    })
    const ghost: GhostClient = { getPostsBySlugs: vi.fn(async () => []) }

    // データは存在するのでDropNotFoundErrorにはならず、Validationエラーになる
    await expect(getDrop('broken', ghost, data)).rejects.not.toThrow(DropNotFoundError)
    await expect(getDrop('broken', ghost, data)).rejects.toThrow(DropValidationError)
  })
})

describe('getDrop: 商品マージ', () => {
  it('product アイテムに商品データが解決される', async () => {
    writeDrop('vol-01', {
      id: 'vol-01',
      title: 'Vol.1',
      publishedAt: '2026-12-21',
      pages: {
        '1': [
          { type: 'product', product: 'sample-tee', layout: 'lead' },
          { type: 'article', article: 'hello-ghost', layout: 'column' }
        ]
      }
    })
    const ghost: GhostClient = {
      getPostsBySlugs: vi.fn(async (slugs) => slugs.map(makeGhostPost))
    }
    const result = await getDrop('vol-01', ghost, data)
    expect(result.pages['1'][0]).toEqual({
      type: 'product',
      layout: 'lead',
      product: sampleProducts[0]
    })
    expect(result.pages['1'][1].type).toBe('article')
  })

  it('存在しない商品を参照すると DropValidationError', async () => {
    writeDrop('vol-01', {
      id: 'vol-01',
      title: 'Vol.1',
      publishedAt: '2026-12-21',
      pages: { '1': [{ type: 'product', product: 'no-such-tee', layout: 'lead' }] }
    })
    const ghost: GhostClient = { getPostsBySlugs: vi.fn(async () => []) }
    await expect(getDrop('vol-01', ghost, data)).rejects.toThrow(
      DropValidationError
    )
    await expect(getDrop('vol-01', ghost, data)).rejects.toThrow(
      /not found in products\.json/
    )
  })
})

describe('listDrops / getLatestDrop', () => {
  it('publishedAt の新しい順に並び、最新が先頭になる', async () => {
    writeDrop('vol-01', {
      id: 'vol-01', title: 'Vol.1', publishedAt: '2026-01-01', pages: {}
    })
    writeDrop('2026-winter', {
      id: '2026-winter', title: '冬', publishedAt: '2026-12-01', pages: {}
    })
    writeDrop('vol-02', {
      id: 'vol-02', title: 'Vol.2', publishedAt: '2026-06-01', pages: {}
    })
    const metas = listDrops(data)
    expect(metas.map((m) => m.id)).toEqual(['2026-winter', 'vol-02', 'vol-01'])

    const ghost: GhostClient = { getPostsBySlugs: vi.fn(async () => []) }
    const latest = await getLatestDrop(ghost, data)
    expect(latest?.id).toBe('2026-winter')
  })
})

describe('getDrop: Ghost障害時の縮退', () => {
  it('Ghost取得が失敗しても商品と紙面は表示され、記事だけ省かれる', async () => {
    writeDrop('vol-01', {
      id: 'vol-01',
      title: 'Vol.1',
      publishedAt: '2026-12-21',
      pages: {
        '1': [
          { type: 'product', product: 'sample-tee', layout: 'lead' },
          { type: 'article', article: 'hello-ghost', layout: 'column' },
          { type: 'index' }
        ]
      }
    })
    const ghost: GhostClient = {
      getPostsBySlugs: vi.fn(async () => {
        throw new Error('Ghost is not configured')
      })
    }
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const result = await getDrop('vol-01', ghost, data)
    expect(result.pages['1'].map((i) => i.type)).toEqual(['product', 'index'])
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('failed to fetch articles from Ghost')
    )
    warn.mockRestore()
  })
})

describe('ビルド時取り込みデータ(既定値)', () => {
  it('data/drops の実データが一覧に出る', () => {
    const metas = listDrops()
    expect(metas.map((m) => m.id)).toContain('vol-01')
  })

  it('最新ドロップを既定データで取得できる(Ghost失敗でも落ちない)', async () => {
    const ghost: GhostClient = {
      getPostsBySlugs: vi.fn(async () => {
        throw new Error('down')
      })
    }
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const latest = await getLatestDrop(ghost)
    expect(latest?.id).toBe('vol-01')
    const types = Object.values(latest?.pages ?? {}).flat().map((i) => i.type)
    expect(types).toContain('product')
    expect(types).not.toContain('article')
    warn.mockRestore()
  })
})

describe('listDrops / getLatestDrop: 壊れたドロップの隔離', () => {
  it('検証に失敗したドロップは警告して一覧から外し、他は残る', async () => {
    writeDrop('vol-01', {
      id: 'vol-01', title: 'Vol.1', publishedAt: '2026-01-01', pages: {}
    })
    writeDrop('broken', {
      id: 'broken', title: '壊れた号', publishedAt: '2027-1-5', pages: {}
    })
    writeDrop('vol-02', {
      id: 'vol-02', title: 'Vol.2', publishedAt: '2026-06-01', pages: {}
    })
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const metas = listDrops(data)
    expect(metas.map((m) => m.id)).toEqual(['vol-02', 'vol-01'])
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('Drop "broken" failed validation')
    )

    // 最新取得も壊れたドロップに引きずられない
    const ghost: GhostClient = { getPostsBySlugs: vi.fn(async () => []) }
    const latest = await getLatestDrop(ghost, data)
    expect(latest?.id).toBe('vol-02')
    warn.mockRestore()
  })

  it('壊れたドロップを直接開くとエラーになる', async () => {
    writeDrop('broken', {
      id: 'broken', title: '壊れた号', publishedAt: '2027-02-30', pages: {}
    })
    expect(() => loadDrop('broken', data)).toThrow(DropValidationError)
    const ghost: GhostClient = { getPostsBySlugs: vi.fn(async () => []) }
    await expect(getDrop('broken', ghost, data)).rejects.toThrow(
      DropValidationError
    )
  })

  it('全部壊れていれば一覧は空で、最新は null', async () => {
    writeDrop('broken', {
      id: 'broken', title: '壊れた号', publishedAt: 'not-a-date', pages: {}
    })
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(listDrops(data)).toEqual([])
    const ghost: GhostClient = { getPostsBySlugs: vi.fn(async () => []) }
    await expect(getLatestDrop(ghost, data)).resolves.toBeNull()
    warn.mockRestore()
  })
})
