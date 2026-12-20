import { createGhostClient, GhostApiError } from '../../lib/ghostClient'
import { createMockGhostClient } from '../../lib/mockGhostClient'
import type { GhostClient } from '../../lib/getDrop'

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
    if (useMockGhost) {
      ghost = createMockGhostClient()
    } else {
      const config = useRuntimeConfig()
      if (!config.ghostUrl || !config.ghostContentApiKey) {
        // 未設定のまま fetch して分かりにくい例外にするのではなく、
        // 理由の分かるエラーを投げるクライアントにする。
        // ドロップ／トップはこの例外を受けて記事だけ省いて表示し、
        // 記事ページは正直にエラーになる。
        ghost = {
          async getPostsBySlugs(): Promise<never> {
            throw new GhostApiError(
              'Ghost is not configured (GHOST_URL / GHOST_CONTENT_API_KEY)'
            )
          }
        }
      } else {
        ghost = createGhostClient({
          url: config.ghostUrl,
          contentApiKey: config.ghostContentApiKey
        })
      }
    }
  }
  return ghost
}
