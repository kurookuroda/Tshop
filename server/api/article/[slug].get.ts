import { getArticle, ArticleSlugError, ArticleNotFoundError } from '../../../lib/getArticle'
import { getGhost } from '../../utils/shop'

export default defineEventHandler(async (event) => {
  const slug = getRouterParam(event, 'slug') ?? ''

  try {
    return await getArticle(slug, getGhost())
  } catch (err) {
    if (err instanceof ArticleSlugError) {
      throw createError({ statusCode: 400, statusMessage: 'Invalid article slug' })
    }
    if (err instanceof ArticleNotFoundError) {
      throw createError({ statusCode: 404, statusMessage: `Article "${slug}" not found` })
    }
    throw err
  }
})
