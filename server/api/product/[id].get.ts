import {
  getProduct,
  isValidProductId,
  ProductNotFoundError,
  ProductValidationError
} from '../../../lib/getProduct'
import { PRODUCTS_PATH } from '../../utils/shop'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id') ?? ''

  if (!isValidProductId(id)) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid product id' })
  }

  try {
    return await getProduct(PRODUCTS_PATH, id)
  } catch (err) {
    if (err instanceof ProductNotFoundError) {
      throw createError({ statusCode: 404, statusMessage: `Product "${id}" not found` })
    }
    if (err instanceof ProductValidationError) {
      console.error(`[ERROR] products.json is invalid: ${err.message}`)
      throw createError({ statusCode: 500, statusMessage: 'Product data is invalid' })
    }
    throw err
  }
})
