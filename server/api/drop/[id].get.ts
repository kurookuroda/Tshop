import { getDrop } from '../../../lib/getDrop'
import { DropValidationError, isValidDropId } from '../../../lib/validateDrop'
import { ProductValidationError } from '../../../lib/getProduct'
import { DROPS_DIR, PRODUCTS_PATH, getGhost, useMockGhost } from '../../utils/shop'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')

  if (!id || !isValidDropId(id)) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Invalid drop id (expected a slug like "vol-01")'
    })
  }

  try {
    const drop = await getDrop(DROPS_DIR, PRODUCTS_PATH, id, getGhost())
    if (useMockGhost) {
      console.warn(`[MOCK_GHOST] Drop "${id}" served with synthetic article data`)
    }
    return drop
  } catch (err) {
    if (err instanceof DropValidationError || err instanceof ProductValidationError) {
      // データ不整合はサーバーエラー(500)。クライアント起因ではないため404にしない
      console.error(`[ERROR] Drop validation failed for "${id}": ${err.message}`)
      throw createError({ statusCode: 500, statusMessage: 'Drop data is invalid' })
    }
    if (
      err instanceof Error &&
      'code' in err &&
      (err as NodeJS.ErrnoException).code === 'ENOENT'
    ) {
      throw createError({ statusCode: 404, statusMessage: `Drop "${id}" not found` })
    }
    throw err
  }
})
