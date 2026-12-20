import { describe, it, expect } from 'vitest'
import { validateDrop, DropValidationError } from './validateDrop'

const baseValid = {
  id: '2026-08',
  title: '2026年8月号',
  publishedAt: '2026-08-27',
  pages: {
    '1': [{ type: 'article', article: 'hello-ghost', layout: 'lead' }]
  }
}

describe('validateDrop: 正常系', () => {
  it('正常なDropを受け付ける', () => {
    expect(() => validateDrop(baseValid, '2026-08')).not.toThrow()
  })

  it('pagesが複数ある', () => {
    const drop = {
      ...baseValid,
      pages: {
        '1': [{ type: 'article', article: 'a', layout: 'lead' }],
        '2': [{ type: 'article', article: 'b', layout: 'column' }]
      }
    }
    expect(() => validateDrop(drop, '2026-08')).not.toThrow()
  })

  it.each(['1', '2', '10'])('ページ番号が %s でもOK', (pageNum) => {
    const drop = {
      ...baseValid,
      pages: { [pageNum]: [{ type: 'article', article: 'a', layout: 'lead' }] }
    }
    expect(() => validateDrop(drop, '2026-08')).not.toThrow()
  })

  it.each(['lead', 'column', 'small'])('article / %s', (layout) => {
    const drop = {
      ...baseValid,
      pages: { '1': [{ type: 'article', article: 'a', layout }] }
    }
    expect(() => validateDrop(drop, '2026-08')).not.toThrow()
  })

  it.each(['ad', 'index'])('未実装の %s も構造的に受け付ける', (type) => {
    const drop = {
      ...baseValid,
      pages: { '1': [{ type }] } // layoutなどは一切なくてもOK
    }
    expect(() => validateDrop(drop, '2026-08')).not.toThrow()
  })
})

describe('validateDrop: 異常系', () => {
  it('JSONがobjectではない', () => {
    expect(() => validateDrop('not an object', '2026-08')).toThrow(DropValidationError)
    expect(() => validateDrop(null, '2026-08')).toThrow(DropValidationError)
    expect(() => validateDrop([1, 2, 3], '2026-08')).toThrow(DropValidationError)
  })

  it('idがない', () => {
    const { id, ...rest } = baseValid
    expect(() => validateDrop(rest, '2026-08')).toThrow(/Drop.id must be/)
  })

  it('filenameとidが違う', () => {
    expect(() => validateDrop(baseValid, '2026-09')).toThrow(/Drop ID mismatch/)
  })

  it('titleがない', () => {
    const { title, ...rest } = baseValid
    expect(() => validateDrop(rest, '2026-08')).toThrow(/Drop.title must be/)
  })

  it('publishedAtがない', () => {
    const { publishedAt, ...rest } = baseValid
    expect(() => validateDrop(rest, '2026-08')).toThrow(/Drop.publishedAt must be/)
  })

  it('pagesがない', () => {
    const { pages, ...rest } = baseValid
    expect(() => validateDrop(rest, '2026-08')).toThrow(/Drop.pages must be/)
  })

  it('page番号が "0"', () => {
    const drop = { ...baseValid, pages: { '0': [] } }
    expect(() => validateDrop(drop, '2026-08')).toThrow(/Page key must be/)
  })

  it('page番号が "01"', () => {
    const drop = { ...baseValid, pages: { '01': [] } }
    expect(() => validateDrop(drop, '2026-08')).toThrow(/Page key must be/)
  })

  it('page番号が "abc"', () => {
    const drop = { ...baseValid, pages: { abc: [] } }
    expect(() => validateDrop(drop, '2026-08')).toThrow(/Page key must be/)
  })

  it('itemsがarrayではない', () => {
    const drop = { ...baseValid, pages: { '1': { type: 'article' } } }
    expect(() => validateDrop(drop, '2026-08')).toThrow(/must be an array/)
  })

  it('itemがobjectではない', () => {
    const drop = { ...baseValid, pages: { '1': ['not an object'] } }
    expect(() => validateDrop(drop, '2026-08')).toThrow(/item must be an object/)
  })

  it('typeがない', () => {
    const drop = { ...baseValid, pages: { '1': [{ article: 'a', layout: 'lead' }] } }
    expect(() => validateDrop(drop, '2026-08')).toThrow(/type must be/)
  })

  it('typeが未知の値', () => {
    const drop = {
      ...baseValid,
      pages: { '1': [{ type: 'articel', article: 'a', layout: 'lead' }] }
    }
    expect(() => validateDrop(drop, '2026-08')).toThrow(/unknown type/)
  })

  it('layoutがない(article)', () => {
    const drop = { ...baseValid, pages: { '1': [{ type: 'article', article: 'a' }] } }
    expect(() => validateDrop(drop, '2026-08')).toThrow(/requires "layout"/)
  })

  it('articleなのにslugがない', () => {
    const drop = { ...baseValid, pages: { '1': [{ type: 'article', layout: 'lead' }] } }
    expect(() => validateDrop(drop, '2026-08')).toThrow(/requires non-empty "article"/)
  })

  it('articleなのに不正なlayout', () => {
    const drop = {
      ...baseValid,
      pages: { '1': [{ type: 'article', article: 'a', layout: 'huge' }] }
    }
    expect(() => validateDrop(drop, '2026-08')).toThrow(/invalid layout/)
  })
})

describe('validateDrop: product アイテムとドロップID', () => {
  it('product アイテムを受け付ける', () => {
    const drop = {
      ...baseValid,
      pages: { '1': [{ type: 'product', product: 'sample-tee', layout: 'lead' }] }
    }
    expect(() => validateDrop(drop, '2026-08')).not.toThrow()
  })

  it('product なのに id がない', () => {
    const drop = {
      ...baseValid,
      pages: { '1': [{ type: 'product', layout: 'lead' }] }
    }
    expect(() => validateDrop(drop, '2026-08')).toThrow(/requires non-empty "product"/)
  })

  it('自由な slug のドロップIDを受け付ける', () => {
    const drop = { ...baseValid, id: 'vol-01' }
    expect(() => validateDrop(drop, 'vol-01')).not.toThrow()
  })

  it('不正なドロップID(大文字・記号)を弾く', () => {
    const drop = { ...baseValid, id: 'Vol_01!' }
    expect(() => validateDrop(drop, 'Vol_01!')).toThrow(/must match/)
  })
})

describe('validateDrop: publishedAt の形式と実在', () => {
  it.each([
    '2027-1-5',
    '2027/01/05',
    '20270105',
    '2027-01-05T00:00:00Z',
    '2027-02-30',
    '2027-13-01',
    '2027-00-10',
    '2027-04-31',
    '2023-02-29'
  ])('%s を弾く', (publishedAt) => {
    const drop = { ...baseValid, publishedAt }
    expect(() => validateDrop(drop, '2026-08')).toThrow(
      /Drop\.publishedAt must be a real date in YYYY-MM-DD format/
    )
  })

  it.each(['2026-08-27', '2024-02-29', '2999-12-31'])(
    '%s を受け付ける(未来日付も仕様として許可)',
    (publishedAt) => {
      const drop = { ...baseValid, publishedAt }
      expect(() => validateDrop(drop, '2026-08')).not.toThrow()
    }
  )
})

describe('validateDrop: 記事 slug の文字種', () => {
  it.each(['a,b', 'a[b]', 'a:b', "a'b", 'a b', 'a+b'])(
    '不正な記事 slug %j を弾く',
    (article) => {
      const drop = {
        ...baseValid,
        pages: { '1': [{ type: 'article', article, layout: 'lead' }] }
      }
      expect(() => validateDrop(drop, '2026-08')).toThrow(/invalid article slug/)
    }
  )

  it.each(['hello-ghost', '日本語スラッグ', 'a_b-1'])(
    '正しい記事 slug %j を受け付ける',
    (article) => {
      const drop = {
        ...baseValid,
        pages: { '1': [{ type: 'article', article, layout: 'lead' }] }
      }
      expect(() => validateDrop(drop, '2026-08')).not.toThrow()
    }
  )
})
