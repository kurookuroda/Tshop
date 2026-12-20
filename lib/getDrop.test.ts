import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { getDrop, loadDropFile, listDrops, getLatestDrop, type GhostClient } from './getDrop'
import { DropValidationError } from './validateDrop'
import type { GhostPost } from '../types/drop'

let dir: string
let dropsDir: string
let productsPath: string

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

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'drops-test-'))
  dropsDir = join(dir, 'drops')
  await mkdir(dropsDir)
  productsPath = join(dir, 'products.json')
  await writeFile(productsPath, JSON.stringify(sampleProducts), 'utf-8')
})

afterEach(async () => {
  await rm(dir, { recursive: true, force: true })
})

async function writeDrop(id: string, content: unknown) {
  await writeFile(join(dropsDir, `${id}.json`), JSON.stringify(content), 'utf-8')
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
    await writeDrop('2026-08', {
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

    const result = await getDrop(dropsDir, productsPath, '2026-08', ghost)

    expect(result.pages['1']).toHaveLength(1)
    expect(result.pages['1'][0]).toEqual({
      type: 'article',
      layout: 'lead',
      article: makeGhostPost('hello-ghost')
    })
  })

  it('複数記事を取得できる', async () => {
    await writeDrop('2026-08', {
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

    const result = await getDrop(dropsDir, productsPath, '2026-08', ghost)
    expect(result.pages['1']).toHaveLength(2)
    expect(result.pages['1'].map((i) => i.article?.slug)).toEqual(['post-a', 'post-b'])
  })

  it('同じ記事が複数ページにあっても1回だけGhostへ問い合わせる', async () => {
    await writeDrop('2026-08', {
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

    await getDrop(dropsDir, productsPath, '2026-08', ghost)

    expect(getPostsBySlugs).toHaveBeenCalledTimes(1)
    expect(getPostsBySlugs).toHaveBeenCalledWith(['interview'])
  })

  it('Ghostに存在しない記事はスキップされる', async () => {
    await writeDrop('2026-08', {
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

    const result = await getDrop(dropsDir, productsPath, '2026-08', ghost)

    expect(result.pages['1']).toHaveLength(1)
    expect(result.pages['1'][0].article?.slug).toBe('ok-post')

    warn.mockRestore()
  })

  it('欠損記事についてconsole.warnが呼ばれる', async () => {
    await writeDrop('2026-08', {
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

    await getDrop(dropsDir, productsPath, '2026-08', ghost)

    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('article "deleted-post" not found in Ghost')
    )
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('page=1 position=0'))

    warn.mockRestore()
  })

  it('ad/indexはGhost APIへ問い合わせない', async () => {
    await writeDrop('2026-08', {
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

    const result = await getDrop(dropsDir, productsPath, '2026-08', ghost)

    // slugが一つもないので空配列で呼ばれる(記事系が0件なため)
    expect(getPostsBySlugs).toHaveBeenCalledWith([])
    expect(result.pages['1']).toEqual([
      { type: 'ad', layout: 'half-page' },
      { type: 'index' }
    ])
  })

  it('articleとad/indexが混在していても、Ghostへはarticleのslugだけ渡す', async () => {
    await writeDrop('2026-08', {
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

    const result = await getDrop(dropsDir, productsPath, '2026-08', ghost)

    expect(getPostsBySlugs).toHaveBeenCalledTimes(1)
    expect(getPostsBySlugs).toHaveBeenCalledWith(['article-a', 'article-c'])

    expect(result.pages['1']).toHaveLength(4)
    expect(result.pages['1'][0]).toEqual({ type: 'ad', layout: 'half-page' })
    expect(result.pages['1'][1].article?.slug).toBe('article-a')
    expect(result.pages['1'][2]).toEqual({ type: 'index' })
    expect(result.pages['1'][3].article?.slug).toBe('article-c')
  })

  it('空Dropでも動く', async () => {
    await writeDrop('2026-08', {
      id: '2026-08',
      title: 'サンプルドロップ',
      publishedAt: '2026-08-27',
      pages: {}
    })

    const ghost: GhostClient = {
      getPostsBySlugs: vi.fn(async () => [])
    }

    const result = await getDrop(dropsDir, productsPath, '2026-08', ghost)
    expect(result.pages).toEqual({})
  })

  it('GhostClientが空配列を返しても動く(全記事欠損)', async () => {
    await writeDrop('2026-08', {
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
    const result = await getDrop(dropsDir, productsPath, '2026-08', ghost)

    expect(result.pages['1']).toEqual([])
    warn.mockRestore()
  })

  it('loadDropFileのValidationErrorがそのまま伝播する', async () => {
    await writeDrop('2026-08', {
      id: '2026-09', // わざとファイル名と不一致
      title: 'サンプルドロップ',
      publishedAt: '2026-08-27',
      pages: {}
    })

    const ghost: GhostClient = { getPostsBySlugs: vi.fn(async () => []) }

    await expect(getDrop(dropsDir, productsPath, '2026-08', ghost)).rejects.toThrow(DropValidationError)
    await expect(getDrop(dropsDir, productsPath, '2026-08', ghost)).rejects.toThrow(/Drop ID mismatch/)
  })

  it('順序が維持される: GhostのAPI返却順に依存しない', async () => {
    await writeDrop('2026-08', {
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

    const result = await getDrop(dropsDir, productsPath, '2026-08', ghost)

    expect(result.pages['1'].map((i) => i.article?.slug)).toEqual([
      'article-a',
      'article-b'
    ])
  })
})

describe('loadDropFile', () => {
  it('正常なJSONを読み込める', async () => {
    await writeDrop('2026-08', {
      id: '2026-08',
      title: 'サンプルドロップ',
      publishedAt: '2026-08-27',
      pages: {}
    })
    const drop = await loadDropFile(dropsDir, '2026-08')
    expect(drop.id).toBe('2026-08')
  })
})

describe('loadDropFile: ファイル未存在', () => {
  it('存在しないdropIdを渡すとENOENTエラーになる', async () => {
    const ghost: GhostClient = { getPostsBySlugs: vi.fn(async () => []) }

    await expect(getDrop(dropsDir, productsPath, 'nonexistent-drop', ghost)).rejects.toMatchObject({
      code: 'ENOENT'
    })
  })

  it('DropValidationErrorとENOENTを区別できる', async () => {
    // 壊れたJSON(idファイル名不一致)のケース
    await writeDrop('broken', {
      id: 'wrong-id',
      title: 'x',
      publishedAt: '2026-08-01',
      pages: {}
    })
    const ghost: GhostClient = { getPostsBySlugs: vi.fn(async () => []) }

    // ファイルは存在するのでENOENTにはならず、Validationエラーになる
    await expect(getDrop(dropsDir, productsPath, 'broken', ghost)).rejects.not.toMatchObject({
      code: 'ENOENT'
    })
    await expect(getDrop(dropsDir, productsPath, 'broken', ghost)).rejects.toThrow(DropValidationError)
  })
})

describe('getDrop: 商品マージ', () => {
  it('product アイテムに商品データが解決される', async () => {
    await writeDrop('vol-01', {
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
    const result = await getDrop(dropsDir, productsPath, 'vol-01', ghost)
    expect(result.pages['1'][0]).toEqual({
      type: 'product',
      layout: 'lead',
      product: sampleProducts[0]
    })
    expect(result.pages['1'][1].type).toBe('article')
  })

  it('存在しない商品を参照すると DropValidationError', async () => {
    await writeDrop('vol-01', {
      id: 'vol-01',
      title: 'Vol.1',
      publishedAt: '2026-12-21',
      pages: { '1': [{ type: 'product', product: 'no-such-tee', layout: 'lead' }] }
    })
    const ghost: GhostClient = { getPostsBySlugs: vi.fn(async () => []) }
    await expect(getDrop(dropsDir, productsPath, 'vol-01', ghost)).rejects.toThrow(
      DropValidationError
    )
    await expect(getDrop(dropsDir, productsPath, 'vol-01', ghost)).rejects.toThrow(
      /not found in products\.json/
    )
  })
})

describe('listDrops / getLatestDrop', () => {
  it('publishedAt の新しい順に並び、最新が先頭になる', async () => {
    await writeDrop('vol-01', {
      id: 'vol-01', title: 'Vol.1', publishedAt: '2026-01-01', pages: {}
    })
    await writeDrop('2026-winter', {
      id: '2026-winter', title: '冬', publishedAt: '2026-12-01', pages: {}
    })
    await writeDrop('vol-02', {
      id: 'vol-02', title: 'Vol.2', publishedAt: '2026-06-01', pages: {}
    })
    const metas = await listDrops(dropsDir)
    expect(metas.map((m) => m.id)).toEqual(['2026-winter', 'vol-02', 'vol-01'])

    const ghost: GhostClient = { getPostsBySlugs: vi.fn(async () => []) }
    const latest = await getLatestDrop(dropsDir, productsPath, ghost)
    expect(latest?.id).toBe('2026-winter')
  })
})
