// ドロップ(発売の区切り)と商品の型定義
//
// 正本の線引き:
//   - 並び     : data/drops/<id>.json (どの商品・読み物を、どの面に、どの大きさで置くか)
//   - 商品情報 : data/products.json    (名前・価格・サイズ・決済リンク・残数表示)
//   - 読み物   : Ghost                 (デザインの由来、制作記。商品とは slug で結ぶ)
//   - 在庫実数 : 店側の在庫管理        (サイトの残数表示は写し)

export type Layout = 'lead' | 'column' | 'small'

export type ArticleItem = {
  type: 'article'
  article: string // Ghost slug
  layout: Layout
}

export type ProductItem = {
  type: 'product'
  product: string // products.json の id
  layout: Layout
}

export type FutureItem = {
  type: 'ad' | 'index'
  [key: string]: unknown // layoutを含め、内容は未確定なので自由
}

export type DropItem = ArticleItem | ProductItem | FutureItem

export interface DropSchema {
  id: string // 自由な slug (例: "vol-01", "2026-winter")。月次前提にしない
  title: string
  publishedAt: string // 最新ドロップはこの日付の新しい順で決める
  pages: Record<string, DropItem[]>
}

export interface DropMeta {
  id: string
  title: string
  publishedAt: string
}

// --- 商品 ---

// 残数表示は正確な数ではなく、この3段階の粗さにする
export type StockLabel = '在庫あり' | '残りわずか' | '売り切れ'

export interface ProductSize {
  size: string
  stockLabel: StockLabel
  // サイズごとの Stripe Payment Link。売り切れ等で買えない場合は null
  paymentLink: string | null
}

export interface Product {
  id: string
  name: string
  price: number // 円。税込表示の前提
  image: string // public/images/ 配下のパス (例: "/images/sample-tee.svg")
  storySlug?: string // 読み物(Ghost記事)の slug
  sizes: ProductSize[]
}

// --- Ghost ---

export interface GhostPost {
  slug: string
  title: string
  html: string
  excerpt?: string
  feature_image?: string
  published_at: string
  authors?: { name: string; slug: string }[]
  tags?: { name: string; slug: string }[]
}

// --- マージ済み(描画用) ---

export interface MergedDropItem {
  type: string
  layout?: string
  article?: GhostPost
  product?: Product
}

export interface MergedDrop {
  id: string
  title: string
  publishedAt: string
  pages: Record<string, MergedDropItem[]>
}
