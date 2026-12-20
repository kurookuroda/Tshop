/** 円表示。例: 4500 -> "¥4,500" (クライアント側でも使うので fs 非依存の別ファイル) */
export function formatPrice(price: number): string {
  return `¥${price.toLocaleString('ja-JP')}`
}
