import { readFile, readdir } from 'node:fs/promises'
import { validateDrop, DropValidationError } from './validateDrop'
import { loadProducts } from './getProduct'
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

export async function loadDropFile(
  dropsDir: string,
  dropId: string
): Promise<DropSchema> {
  const raw = await readFile(`${dropsDir}/${dropId}.json`, 'utf-8')
  const parsed = JSON.parse(raw)
  return validateDrop(parsed, dropId)
}

/** 全ドロップの一覧。publishedAt の新しい順(最新が先頭) */
export async function listDrops(dropsDir: string): Promise<DropMeta[]> {
  const files = await readdir(dropsDir)
  const metas: DropMeta[] = []
  for (const file of files.filter((f) => f.endsWith('.json'))) {
    const id = file.slice(0, -'.json'.length)
    const drop = await loadDropFile(dropsDir, id)
    metas.push({ id: drop.id, title: drop.title, publishedAt: drop.publishedAt })
  }
  return metas.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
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
  dropsDir: string,
  productsPath: string,
  dropId: string,
  ghost: GhostClient
): Promise<MergedDrop> {
  const drop = await loadDropFile(dropsDir, dropId)
  const products = await loadProducts(productsPath)
  const productMap = new Map(products.map((p) => [p.id, p]))

  const slugs = collectArticleSlugs(drop)
  const posts = await ghost.getPostsBySlugs(slugs)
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
  dropsDir: string,
  productsPath: string,
  ghost: GhostClient
): Promise<MergedDrop | null> {
  const metas = await listDrops(dropsDir)
  if (metas.length === 0) return null
  return getDrop(dropsDir, productsPath, metas[0].id, ghost)
}

