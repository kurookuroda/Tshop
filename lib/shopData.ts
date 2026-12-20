// 店のデータ（ドロップの並び・商品情報）のビルド時取り込み
//
// 以前は実行時に './data/...' を相対パスで readFile していたが、
// ビルド成果物（.output）には data/ が含まれず、デプロイ先
// （Vercel のサーバーレス等）で ENOENT になる恐れがあった。
// そのため、データはビルド時に import してバンドルへ含める。
// 代償として、データの変更は再デプロイ（再ビルド）が必要になる。
//
// 注意: import.meta.glob は Vite(テスト・クライアント)では動くが
// Nitro のサーバービルドでは変換されず実行時エラーになるため、
// ドロップはここへ明示的に import して登録する。
// 新しいドロップを足すときは、data/drops/<id>.json を作り、
// 下の import と drops への登録を1行ずつ足すこと。

import productsJson from '../data/products.json'
import vol01 from '../data/drops/vol-01.json'

export interface ShopData {
  /** ドロップID → ドロップJSONの中身（未検証） */
  drops: Record<string, unknown>
  /** products.json の中身（未検証） */
  products: unknown
}

export const bundledShopData: ShopData = {
  drops: {
    'vol-01': vol01
  },
  products: productsJson
}
