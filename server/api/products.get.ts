import { loadProducts, ProductValidationError } from '../../lib/getProduct'
import { PRODUCTS_PATH } from '../utils/shop'

export default defineEventHandler(async () => {
  try {
    return await loadProducts(PRODUCTS_PATH)
  } catch (err) {
    if (err instanceof ProductValidationError) {
      console.error(`[ERROR] products.json is invalid: ${err.message}`)
      throw createError({ statusCode: 500, statusMessage: 'Product data is invalid' })
    }
    throw err
  }
})
