import { validateDrop, DropValidationError } from './validateDrop'
import { loadProducts } from './getProduct'
import { bundledShopData, type ShopData } from './shopData'
import type {
  DropSchema,
  DropItem,
  DropMeta,
  MergedDrop,
  MergedDropItem,
  GhostPost,
  Product
} from '../types/drop'

export interface GhostClient {
  getPostsBySlugs(slugs: string[]): Promise<GhostPost[]>
}

/** 指定 id のドロップが無い(404 にする) */
export class DropNotFoundError extends Error {}

/**
 * ドロップ1件を検証して返す。データはビルド時に取り込んだものを使う
 * （lib/shopData.ts）。テストでは data を差し替えられる。
 */
export function loadDrop(
  dropId: string,
  data: ShopData = bundledShopData
): DropSchema {
  if (!(dropId in data.drops)) {
    throw new DropNotFoundError(`Drop "${dropId}" not found`)
  }
  return validateDrop(data.drops[dropId], dropId)
}

/**
 * 全ドロップの一覧。publishedAt の新しい順(最新が先頭)。
 * 検証に失敗したドロップは警告を出して一覧から外す。
 * 1件の書き間違いでトップ全体を500にしないため。
 * そのドロップを直接開いた場合は loadDrop/getDrop がエラーにする。
 */
export function listDrops(data: ShopData = bundledShopData): DropMeta[] {
  const metas: DropMeta[] = []
  for (const id of Object.keys(data.drops)) {
    try {
      const drop = loadDrop(id, data)
      metas.push({ id: drop.id, title: drop.title, publishedAt: drop.publishedAt })
    } catch (err) {
      console.warn(
        `[WARN] Drop "${id}" failed validation and was skipped from the list: ${
          err instanceof Error ? err.message : String(err)
        }`
      )
    }
  }
  return metas.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
}

/** 指定slugの記事を含むドロップIDの一覧(Webhookのキャッシュ破棄対象の特定用) */
export function findDropsContainingSlug(
  targetSlug: string,
  data: ShopData = bundledShopData
): string[] {
  const matched: string[] = []
  for (const id of Object.keys(data.drops)) {
    let drop: DropSchema
    try {
      drop = loadDrop(id, data)
    } catch {
      // 壊れたドロップは対象特定から外す。呼び出し側は
      // 「見つからない」として全キャッシュ破棄に倒れる
      continue
    }
    const found = Object.values(drop.pages).some((items) =>
      items.some((item) => item.type === 'article' && item.article === targetSlug)
    )
    if (found) matched.push(drop.id)
  }
  return matched
}

function collectArticleSlugs(drop: DropSchema): string[] {
  const slugs = new Set<string>()
  for (const items of Object.values(drop.pages)) {
    for (const item of items) {
      if (item.type === 'article') slugs.add(item.article)
    }
  }
  return [...slugs]
}

function mergeItem(
  item: DropItem,
  postMap: Map<string, GhostPost>,
  productMap: Map<string, Product>,
  context: { dropId: string; pageNum: string; position: number }
): MergedDropItem | null {
  if (item.type === 'product') {
    const product = productMap.get(item.product)
    if (!product) {
      // 商品参照の壊れはデータ不整合。記事と違い、黙って消すと
      // 「置いたはずの商品が無い」ことに気づけないのでエラーにする
      throw new DropValidationError(
        `Drop ${context.dropId}: product "${item.product}" not found in products.json (page=${context.pageNum} position=${context.position})`
      )
    }
    return { type: 'product', layout: item.layout, product }
  }

  if (item.type !== 'article') {
    // FutureItem: layoutはオプショナルなので、存在する場合だけ含める
    const layout = typeof item.layout === 'string' ? item.layout : undefined
    return {
      type: item.type,
      ...(layout !== undefined ? { layout } : {})
    }
  }

  const post = postMap.get(item.article)
  if (!post) {
    console.warn(
      `[WARN] Drop ${context.dropId}: article "${item.article}" not found in Ghost (page=${context.pageNum} position=${context.position})`
    )
    return null
  }
  return { type: 'article', layout: item.layout, article: post }
}

export async function getDrop(
  dropId: string,
  ghost: GhostClient,
  data: ShopData = bundledShopData
): Promise<MergedDrop> {
  const drop = loadDrop(dropId, data)
  const products = loadProducts(data.products)
  const productMap = new Map(products.map((p) => [p.id, p]))

  const slugs = collectArticleSlugs(drop)
  // 読み物は飾り。Ghost 未設定・障害・タイムアウトのときは
  // 記事だけ省いて、商品と紙面は表示する(売り場全体を落とさない)
  let posts: GhostPost[] = []
  try {
    posts = await ghost.getPostsBySlugs(slugs)
  } catch (err) {
    console.warn(
      `[WARN] Drop ${drop.id}: failed to fetch articles from Ghost, rendering without them: ${
        err instanceof Error ? err.message : String(err)
      }`
    )
  }
  const postMap = new Map(posts.map((p) => [p.slug, p]))

  const mergedPages: MergedDrop['pages'] = {}
  for (const [pageNum, items] of Object.entries(drop.pages)) {
    mergedPages[pageNum] = items
      .map((item, position) =>
        mergeItem(item, postMap, productMap, {
          dropId: drop.id,
          pageNum,
          position
        })
      )
      .filter((x): x is MergedDropItem => x !== null)
  }

  return {
    id: drop.id,
    title: drop.title,
    publishedAt: drop.publishedAt,
    pages: mergedPages
  }
}

/** 最新ドロップ(publishedAt が最も新しいもの)をマージ済みで返す。無ければ null */
export async function getLatestDrop(
  ghost: GhostClient,
  data: ShopData = bundledShopData
): Promise<MergedDrop | null> {
  const metas = listDrops(data)
  if (metas.length === 0) return null
  return getDrop(metas[0].id, ghost, data)
}
