import { loadProducts, ProductValidationError } from '../../lib/getProduct'

export default defineEventHandler(async () => {
  try {
    return loadProducts()
  } catch (err) {
    if (err instanceof ProductValidationError) {
      console.error(`[ERROR] products.json is invalid: ${err.message}`)
      throw createError({ statusCode: 500, statusMessage: 'Product data is invalid' })
    }
    throw err
  }
})
