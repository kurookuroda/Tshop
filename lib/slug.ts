// Ghost 記事 slug の文字種制限。記事ページの URL パラメータと、
// ドロップ JSON 内の記事参照の両方で同じ判定を使う。
// 文字(日本語を含む)・数字・ハイフン・アンダースコアだけを許可する。
// Ghost の filter 構文(NQL)で意味を持つ , [ ] : + ' " などを入れさせないための制限。
const SLUG_RE = /^[\p{L}\p{N}_-]{1,191}$/u

export function isValidArticleSlug(slug: string): boolean {
  return SLUG_RE.test(slug)
}
