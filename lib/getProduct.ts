import { readFile } from 'node:fs/promises'
import type { Product, StockLabel } from '../types/drop'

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

export async function loadProducts(productsPath: string): Promise<Product[]> {
  const raw = await readFile(productsPath, 'utf-8')
  return validateProducts(JSON.parse(raw))
}

export async function getProduct(
  productsPath: string,
  productId: string
): Promise<Product> {
  const products = await loadProducts(productsPath)
  const product = products.find((p) => p.id === productId)
  if (!product) {
    throw new ProductNotFoundError(`Product "${productId}" not found`)
  }
  return product
}

export { formatPrice } from './formatPrice'
