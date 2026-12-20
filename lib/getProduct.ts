import type { Product, StockLabel } from '../types/drop'
import { bundledShopData } from './shopData'

export class ProductValidationError extends Error {}

/** 指定 id の商品が products.json に無い(404 にする) */
export class ProductNotFoundError extends Error {}

export const STOCK_LABELS: StockLabel[] = ['在庫あり', '残りわずか', '売り切れ']

const PRODUCT_ID_RE = /^[a-z0-9][a-z0-9-]*$/

export function isValidProductId(id: string): boolean {
  return PRODUCT_ID_RE.test(id)
}

/**
 * products.json の中身を検証する。
 * 価格は正の整数(円)、paymentLink は null か https URL、
 * stockLabel は3段階のいずれか、id は重複しないこと。
 */
export function validateProducts(raw: unknown): Product[] {
  if (!Array.isArray(raw)) {
    throw new ProductValidationError('products.json must be an array')
  }
  const seen = new Set<string>()
  raw.forEach((item, i) => {
    const loc = `products[${i}]`
    if (typeof item !== 'object' || item === null || Array.isArray(item)) {
      throw new ProductValidationError(`${loc}: product must be an object`)
    }
    const obj = item as Record<string, unknown>

    if (typeof obj.id !== 'string' || !isValidProductId(obj.id)) {
      throw new ProductValidationError(
        `${loc}: id must match ${PRODUCT_ID_RE}: got ${JSON.stringify(obj.id)}`
      )
    }
    if (seen.has(obj.id)) {
      throw new ProductValidationError(`${loc}: duplicate product id "${obj.id}"`)
    }
    seen.add(obj.id)

    if (typeof obj.name !== 'string' || obj.name.length === 0) {
      throw new ProductValidationError(`${loc}: name must be a non-empty string`)
    }
    if (
      typeof obj.price !== 'number' ||
      !Number.isInteger(obj.price) ||
      obj.price <= 0
    ) {
      throw new ProductValidationError(
        `${loc}: price must be a positive integer (JPY): got ${JSON.stringify(obj.price)}`
      )
    }
    if (typeof obj.image !== 'string' || obj.image.length === 0) {
      throw new ProductValidationError(`${loc}: image must be a non-empty string`)
    }
    if (
      obj.storySlug !== undefined &&
      (typeof obj.storySlug !== 'string' || obj.storySlug.length === 0)
    ) {
      throw new ProductValidationError(
        `${loc}: storySlug must be a non-empty string when present`
      )
    }
    if (!Array.isArray(obj.sizes) || obj.sizes.length === 0) {
      throw new ProductValidationError(`${loc}: sizes must be a non-empty array`)
    }
    obj.sizes.forEach((sizeRaw, j) => validateProductSize(sizeRaw, `${loc}.sizes[${j}]`))
  })
  return raw as Product[]
}

function validateProductSize(raw: unknown, loc: string): void {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new ProductValidationError(`${loc}: size must be an object`)
  }
  const obj = raw as Record<string, unknown>

  if (typeof obj.size !== 'string' || obj.size.length === 0) {
    throw new ProductValidationError(`${loc}: size must be a non-empty string`)
  }
  if (!STOCK_LABELS.includes(obj.stockLabel as StockLabel)) {
    throw new ProductValidationError(
      `${loc}: stockLabel must be one of ${STOCK_LABELS.join(', ')}: got ${JSON.stringify(obj.stockLabel)}`
    )
  }
  if (obj.paymentLink !== null) {
    if (typeof obj.paymentLink !== 'string' || !isHttpsUrl(obj.paymentLink)) {
      throw new ProductValidationError(
        `${loc}: paymentLink must be null or an https URL: got ${JSON.stringify(obj.paymentLink)}`
      )
    }
  }
  // 売り切れ表示なのに買えるリンクがあるのは矛盾するので弾く
  if (obj.stockLabel === '売り切れ' && obj.paymentLink !== null) {
    throw new ProductValidationError(
      `${loc}: stockLabel "売り切れ" requires paymentLink to be null`
    )
  }
}

function isHttpsUrl(value: string): boolean {
  try {
    return new URL(value).protocol === 'https:'
  } catch {
    return false
  }
}

export interface LoadProductsOptions {
  /**
   * 本番として扱うか。省略時は NODE_ENV が development / test 以外なら本番扱い。
   * 本番では、サンプルの REPLACE_ME リンクが残っていたらエラーにする
   * （差し替え忘れのまま購入ボタンが死んだリンクで公開される事故の防止）。
   */
  production?: boolean
  /**
   * モックアップ表示として扱うか。省略時は環境変数 MOCKUP=true で有効。
   * 有効なときは REPLACE_ME ガードを外す代わりに警告ログを出す
   * （画面側でもモックアップ表示のバナーを出す）。
   * 本販売を始めるときは MOCKUP を外すこと。ガードが戻る。
   */
  mockup?: boolean
}

/**
 * 商品データを検証して返す。引数を省略すると、ビルド時に取り込んだ
 * data/products.json を使う。
 */
export function loadProducts(
  raw: unknown = bundledShopData.products,
  options: LoadProductsOptions = {}
): Product[] {
  const products = validateProducts(raw)
  // prerender 中は NODE_ENV が production にならない(未設定)ため、
  // 「development / test 以外は本番扱い」にしてビルド時点でも止める。
  // 開発サーバーは development、vitest は test なのでサンプルで動く
  const production =
    options.production ??
    (process.env.NODE_ENV !== 'development' && process.env.NODE_ENV !== 'test')
  const mockup = options.mockup ?? process.env.MOCKUP === 'true'
  if (production) {
    for (const product of products) {
      for (const size of product.sizes) {
        if (size.paymentLink?.includes('REPLACE_ME')) {
          if (mockup) {
            console.warn(
              `[WARN] MOCKUP mode: Product "${product.id}" size "${size.size}" ` +
                'still has a REPLACE_ME paymentLink. Purchases are disabled in the UI.'
            )
            continue
          }
          throw new ProductValidationError(
            `Product "${product.id}" size "${size.size}": paymentLink still contains REPLACE_ME. ` +
              'Set a real Stripe Payment Link before deploying to production, ' +
              'or set MOCKUP=true for a mockup deployment.'
          )
        }
      }
    }
  }
  return products
}

export function getProduct(
  productId: string,
  raw: unknown = bundledShopData.products,
  options: LoadProductsOptions = {}
): Product {
  const products = loadProducts(raw, options)
  const product = products.find((p) => p.id === productId)
  if (!product) {
    throw new ProductNotFoundError(`Product "${productId}" not found`)
  }
  return product
}

export { formatPrice } from './formatPrice'
