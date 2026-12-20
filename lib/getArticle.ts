import type { GhostClient } from './getDrop'
import type { GhostPost } from '../types/drop'

/** slug の形式が不正(400 にする) */
export class ArticleSlugError extends Error {}

/** 指定 slug の記事が Ghost に無い(404 にする) */
export class ArticleNotFoundError extends Error {}

// 文字(日本語を含む)・数字・ハイフン・アンダースコアだけを許可する。
// Ghost の filter 構文(NQL)で意味を持つ , [ ] : + ' " などを入れさせないための制限。
const SLUG_RE = /^[\p{L}\p{N}_-]{1,191}$/u

export function isValidArticleSlug(slug: string): boolean {
  return SLUG_RE.test(slug)
}

/**
 * Ghost から記事を 1 件取得する。
 * 公開済みの記事なら slug を問わず取得できる(下書きは Content API から返らない)。
 */
export async function getArticle(slug: string, ghost: GhostClient): Promise<GhostPost> {
  if (!isValidArticleSlug(slug)) {
    throw new ArticleSlugError(`Invalid article slug: "${slug}"`)
  }

  const posts = await ghost.getPostsBySlugs([slug])
  const post = posts.find((p) => p.slug === slug)
  if (!post) {
    throw new ArticleNotFoundError(`Article "${slug}" not found`)
  }
  return post
}
