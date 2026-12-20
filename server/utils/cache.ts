// useStorage は Nitro のサーバー側自動インポート(グローバル)を使う。
// '#imports' はアプリ側の自動インポート用で、型が合わない

/**
 * ISRキャッシュを無効化するユーティリティ
 *
 * WARNING: Nitroのstorage key形式は環境(Vercel/Node/etc)とstorage driverによって変わる。
 * 確認された形式の例:
 *   - コロン区切り: "nitro:routes:drop:2026-08.json"
 *   - スラッシュ区切り: "nitro:routes/drop/2026-08.json"
 *
 * purge が実キャッシュに届くかは未検証。確実なのは ISR 60秒の自動更新だけなので、
 * Webhook は補助と位置づけること。
 */

/**
 * dropId を含むキーかどうかを判定する
 * 誤マッチを防ぐため、区切り文字(: または /)を含めたパターンで検索する
 */
function matchesDropId(key: string, dropId: string): boolean {
  // コロン区切り: ":drop:2026-08" が現れる
  // スラッシュ区切り: "/drop/2026-08" が現れる
  // "mydrop:2026-08" のような誤マッチを防ぐため、区切り文字を含めたパターンを使う
  const colonPattern = `:drop:${dropId}`
  const slashPattern = `/drop/${dropId}`
  return key.includes(colonPattern) || key.includes(slashPattern)
}

/**
 * 特定のドロップページのISRキャッシュを削除する
 */
export async function invalidateDropCache(dropId: string): Promise<void> {
  const storage = useStorage()
  const keys = await storage.getKeys('nitro:routes')

  const targetKeys = keys.filter((k) => matchesDropId(k, dropId))

  if (targetKeys.length === 0) {
    console.warn(`[cache] No cache keys found for drop "${dropId}"`)
    console.warn(`[cache] Available keys: ${keys.join(', ')}`)
    return
  }

  await Promise.all(targetKeys.map((k) => storage.removeItem(k)))
  console.log(`[cache] Invalidated keys: ${targetKeys.join(', ')}`)
}

/**
 * 全ドロップページのISRキャッシュを削除する
 */
export async function invalidateAllDropCache(): Promise<void> {
  const storage = useStorage()
  const keys = await storage.getKeys('nitro:routes')
  // :drop: または /drop/ を含むキーを対象とする
  const dropKeys = keys.filter((k) => k.includes(':drop:') || k.includes('/drop/'))

  if (dropKeys.length === 0) {
    console.warn('[cache] No drop cache keys found')
    console.warn(`[cache] Available keys: ${keys.join(', ')}`)
    return
  }

  await Promise.all(dropKeys.map((k) => storage.removeItem(k)))
  console.log(`[cache] Invalidated ${dropKeys.length} drop keys`)
}

/**
 * デバッグ用: 現在のstorageキー一覧を返す
 */
export async function getCacheKeys(): Promise<string[]> {
  const storage = useStorage()
  return storage.getKeys('nitro:routes')
}
