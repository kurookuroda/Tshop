import { describe, it, expect, vi } from 'vitest'
import {
  getArticle,
  isValidArticleSlug,
  ArticleSlugError,
  ArticleNotFoundError
} from './getArticle'
import type { GhostClient } from './getDrop'
import type { GhostPost } from '../types/drop'

function post(slug: string): GhostPost {
  return { slug, title: `T-${slug}`, html: '<p>x</p>', published_at: '2026-08-01T00:00:00Z' }
}

function clientReturning(posts: GhostPost[]): GhostClient & { calls: string[][] } {
  const calls: string[][] = []
  return {
    calls,
    async getPostsBySlugs(slugs) {
      calls.push(slugs)
      return posts
    }
  }
}

describe('isValidArticleSlug', () => {
  it.each(['hello-ghost', 'a', 'post_1', '2026-08-news', 'こんにちは-ghost'])(
    '%s を許可する',
    (s) => expect(isValidArticleSlug(s)).toBe(true)
  )

  it.each([
    '',
    'a,b', // NQL の区切り
    'a]b',
    '[a',
    'a:b',
    'a+b',
    "a'b",
    'a b',
    'a/b',
    '../x',
    'x'.repeat(192)
  ])('%j を拒否する', (s) => expect(isValidArticleSlug(s)).toBe(false))
})

describe('getArticle', () => {
  it('該当する記事を返し、Ghost には slug 1 件だけ問い合わせる', async () => {
    const ghost = clientReturning([post('hello-ghost')])
    const result = await getArticle('hello-ghost', ghost)
    expect(result.slug).toBe('hello-ghost')
    expect(ghost.calls).toEqual([['hello-ghost']])
  })

  it('Ghost が空配列を返したら ArticleNotFoundError', async () => {
    await expect(getArticle('nothing', clientReturning([]))).rejects.toBeInstanceOf(
      ArticleNotFoundError
    )
  })

  it('別の slug の記事しか返らなければ ArticleNotFoundError', async () => {
    await expect(
      getArticle('wanted', clientReturning([post('other')]))
    ).rejects.toBeInstanceOf(ArticleNotFoundError)
  })

  it('不正な slug は Ghost に問い合わせず ArticleSlugError', async () => {
    const spy = vi.fn()
    const ghost: GhostClient = { getPostsBySlugs: spy }
    await expect(getArticle('a,b', ghost)).rejects.toBeInstanceOf(ArticleSlugError)
    expect(spy).not.toHaveBeenCalled()
  })

  it('Ghost 側の例外はそのまま投げる(404 や 400 に化けさせない)', async () => {
    const boom = new Error('Ghost down')
    const ghost: GhostClient = {
      async getPostsBySlugs() {
        throw boom
      }
    }
    await expect(getArticle('x', ghost)).rejects.toBe(boom)
  })
})
