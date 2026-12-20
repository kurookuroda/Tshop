import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  validateProducts,
  getProduct,
  formatPrice,
  ProductValidationError,
  ProductNotFoundError
} from './getProduct'

const baseValid = [
  {
    id: 'sample-tee',
    name: 'サンプルTシャツ',
    price: 4500,
    image: '/images/sample-tee.svg',
    storySlug: 'sample-tee-story',
    sizes: [
      { size: 'M', stockLabel: '在庫あり', paymentLink: 'https://buy.stripe.com/REPLACE_ME' },
      { size: 'L', stockLabel: '残りわずか', paymentLink: 'https://buy.stripe.com/REPLACE_ME_L' },
      { size: 'XL', stockLabel: '売り切れ', paymentLink: null }
    ]
  }
]

function clone(): typeof baseValid {
  return JSON.parse(JSON.stringify(baseValid))
}

describe('validateProducts: 正常系', () => {
  it('正常な商品を受け付ける', () => {
    expect(() => validateProducts(clone())).not.toThrow()
  })

  it('storySlug が無くてもよい', () => {
    const products = clone()
    delete (products[0] as Record<string, unknown>).storySlug
    expect(() => validateProducts(products)).not.toThrow()
  })

  it('空配列でもよい', () => {
    expect(validateProducts([])).toEqual([])
  })
})

describe('validateProducts: 異常系', () => {
  it('配列ではない', () => {
    expect(() => validateProducts({})).toThrow(ProductValidationError)
    expect(() => validateProducts(null)).toThrow(ProductValidationError)
  })

  it('id が不正', () => {
    const products = clone()
    products[0].id = 'Sample Tee!'
    expect(() => validateProducts(products)).toThrow(/id must match/)
  })

  it('id が重複', () => {
    const products = [...clone(), ...clone()]
    expect(() => validateProducts(products)).toThrow(/duplicate product id/)
  })

  it.each([0, -100, 4500.5, '4500'])('価格が不正: %s', (price) => {
    const products = clone()
    ;(products[0] as Record<string, unknown>).price = price
    expect(() => validateProducts(products)).toThrow(/price must be a positive integer/)
  })

  it('stockLabel が3段階以外', () => {
    const products = clone()
    products[0].sizes[0].stockLabel = 'たくさんある' as never
    expect(() => validateProducts(products)).toThrow(/stockLabel must be one of/)
  })

  it.each(['http://buy.stripe.com/x', 'buy.stripe.com/x', 'not a url', 123])(
    'paymentLink が https URL ではない: %s',
    (link) => {
      const products = clone()
      ;(products[0].sizes[0] as Record<string, unknown>).paymentLink = link
      expect(() => validateProducts(products)).toThrow(/paymentLink must be null or an https URL/)
    }
  )

  it('売り切れなのに paymentLink がある', () => {
    const products = clone()
    products[0].sizes[2].paymentLink = 'https://buy.stripe.com/REPLACE_ME_XL'
    expect(() => validateProducts(products)).toThrow(/requires paymentLink to be null/)
  })

  it('sizes が空', () => {
    const products = clone()
    products[0].sizes = []
    expect(() => validateProducts(products)).toThrow(/sizes must be a non-empty array/)
  })
})

describe('getProduct / formatPrice', () => {
  let dir: string
  let productsPath: string

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'products-test-'))
    productsPath = join(dir, 'products.json')
    await writeFile(productsPath, JSON.stringify(baseValid), 'utf-8')
  })

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true })
  })

  it('id で商品を取得できる', async () => {
    const product = await getProduct(productsPath, 'sample-tee')
    expect(product.name).toBe('サンプルTシャツ')
    expect(product.price).toBe(4500)
  })

  it('無い id は ProductNotFoundError', async () => {
    await expect(getProduct(productsPath, 'no-such-tee')).rejects.toThrow(
      ProductNotFoundError
    )
  })

  it('円表示に整形する', () => {
    expect(formatPrice(4500)).toBe('¥4,500')
    expect(formatPrice(12000)).toBe('¥12,000')
  })
})
