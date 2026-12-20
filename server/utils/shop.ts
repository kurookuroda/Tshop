import { createGhostClient } from '../../lib/ghostClient'
import { createMockGhostClient } from '../../lib/mockGhostClient'
import type { GhostClient } from '../../lib/getDrop'

export const DROPS_DIR = './data/drops'
export const PRODUCTS_PATH = './data/products.json'

// MOCK_GHOST=true の場合、実際のGhost APIには問い合わせず
// 合成データを返すモッククライアントを使う。
// drops/products の読み込み・バリデーション・マージ処理は
// 通常通り本物のロジックが動くため、レイアウト確認や紙面構成の
// 動作確認をGhost未接続の状態でも行える。
export const useMockGhost = process.env.MOCK_GHOST === 'true'

// Ghost クライアントは最初のリクエスト時に作る。
// 設定不足の例外をモジュール読み込み時ではなくリクエスト内で扱うため。
let ghost: GhostClient | undefined
export function getGhost(): GhostClient {
  if (!ghost) {
    ghost = useMockGhost
      ? createMockGhostClient()
      : createGhostClient({
          url: useRuntimeConfig().ghostUrl,
          contentApiKey: useRuntimeConfig().ghostContentApiKey
        })
  }
  return ghost
}
