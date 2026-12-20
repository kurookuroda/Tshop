# Tシャツ屋（仮）— 紙面型カタログ＋Stripe Payment Links

個人商店向けの T シャツ販売サイトの雛形（Phase 1）。
ghost_newspaper（Ghost＋Nuxt 3＋Vercel のヘッドレス新聞サイト）を複製し、
号→ドロップ、記事→読み物、に置き換えて商品販売を足したもの。

- **完成品中心・広い新規層・個人商店**が前提
- 決済は Stripe Payment Links（サイズごとに1本）。カートは無い
- 在庫管理が痛くなったら Shopify（案B）へ移る。そのとき `data/products.json` が移行の種になる

## 構成

| 役割 | 置き場 |
|---|---|
| 並び（どの商品・読み物を、どの面に、どの大きさで置くか） | `data/drops/<id>.json` |
| 商品情報（名前・価格・サイズ・決済リンク・残数表示） | `data/products.json` |
| 読み物（デザインの由来、制作記） | Ghost（商品とは `storySlug` で結ぶ） |
| 商品写真 | `public/images/`（WebP で置く。見本は SVG） |
| 在庫の実数 | 店側の在庫管理が正本。サイトの残数表示は写し |

ページ:

- `/` ― 最新ドロップ＋商品一覧＋バックナンバー
- `/drop/[id]` ― ドロップページ（ISR 60秒）。ID は自由な slug（例 `vol-01`）。最新は `publishedAt` 順
- `/product/[id]` ― 商品ページ。サイズごとの購入ボタンが Payment Link へ飛ぶ
- `/article/[slug]` ― 読み物（Ghost 記事）
- `/legal` ― 特定商取引法に基づく表示（雛形。を埋めること）
- `/shipping` ― 送料・返品（雛形。を埋めること）

ドロップの面には、商品（`type: "product"`）と読み物（`type: "article"`）を
`lead / column / small` の大きさで混ぜて置ける。

## セットアップ

```bash
npm install # postinstall で nuxt prepare が走る
npm test # vitest
```

Ghost 未接続で動作確認する場合:

```bash
MOCK_GHOST=true npm run dev
```

本番接続は `.env.example` を `.env` にコピーして記入する
（`GHOST_URL`、`GHOST_CONTENT_API_KEY`、`GHOST_WEBHOOK_SECRET`、`SITE_NAME`）。

Ghost Webhook（記事の更新でドロップページのキャッシュを捨てる）:

- Ghost Admin → Integrations → Custom Integration → Webhooks
- Event: `post.published` / `post.updated` / `post.unpublished` / `post.deleted`
- Target URL: `https://<your-domain>/api/webhook/ghost`
- 署名は Ghost の現行方式（HMAC-SHA256、署名対象は「生のボディ＋t」、5分以内のものだけ受け付ける）

## 商品の足し方

1. 商品写真を WebP に変換して `public/images/` へ置く
2. `data/products.json` に商品を足す

```json
{
"id": "kasane-tee-01",
"name": "かさねTシャツ",
"price": 4500,
"image": "/images/kasane-tee-01.webp",
"storySlug": "kasane-tee-story",
"sizes": [
{ "size": "M", "stockLabel": "在庫あり", "paymentLink": "https://buy.stripe.com/…"},
{ "size": "L", "stockLabel": "残りわずか", "paymentLink": "https://buy.stripe.com/…"},
{ "size": "XL", "stockLabel": "売り切れ", "paymentLink": null}
]
}
```

- `price` は円の正の整数（税込表示）
- `stockLabel` は「在庫あり／残りわずか／売り切れ」の3段階。正確な残数は出さない
- `paymentLink` はサイズごとの Stripe Payment Link。売り切れは `null`（検証で弾かれる組み合わせに注意）
- `storySlug` は任意。Ghost の読み物記事の slug

## ドロップの足し方

`data/drops/<id>.json` を作る。ID は小文字英数字とハイフンの slug
（`vol-01`、`2026-winter` など。月次でなくてよい）。

```json
{
"id": "vol-02",
"title": "Vol.2",
"publishedAt": "2027-01-15",
"pages": {
"1": [
{ "type": "product", "product": "kasane-tee-01", "layout": "lead"},
{ "type": "article", "article": "kasane-tee-story", "layout": "column"}
]
}
}
```

存在しない商品を参照するとエラーになる（記事が Ghost に無い場合は警告して落とす）。

## Payment Links の運用

- リンクは**サイズごとに1本**作る
- リンクの**支払い件数上限＝そのサイズの在庫数**に設定する。これが二重販売の防波堤
- 注意: 上限は「完了したセッション数」で数える。コンビニ払いの未払い分が枠を食うことがあるので、運用で様子を見て調整する
- **住所収集**をリンク側で有効化し、対応する国だけを許可する
- **送料レート**をリンク側に複数設定する（国内一律、海外はアジア／北米／欧州／その他などの地域別定額。海外は追跡付きが基本）。購入者が地域に合うものを選ぶ形になるので、`/shipping` の金額表と一致させる
- カードに加えて PayPay・コンビニ払いを有効化する（新規層向け）
- 支払い完了後の戻り先に、お礼と発送目安のページを指定する
- 通貨は円建てのまま（海外カードでも円で決済される）
- 手数料の目安（2026-11-27 公式料金で確認）: カード 3.6%、コンビニ 3.6%（最低120円）、PayPay 3.98%。初期費用・月額なし。返金しても元の手数料は戻らない

## 在庫の運用

1. 売れたら Stripe から通知メールが来る
2. 在庫管理からその分を引く
3. 残数表示が変わる場合だけ `data/products.json` を直して push する（ISR 60秒で反映）
4. 発送したら、Stripe 側に発送済みを記録する

商品数が少ないうちはこの手作業で回る。
「売り切れ管理が痛くなった」時点が、Shopify（案B）へ移る合図。

## 既知の制約

- **カートが無い**ので、複数点買うと送料が点数分かかる。対策は、セット商品のリンクを別に作るか、同梱分の送料を後で返金するか。複数点購入が増えてきたら案Bへ移る合図のひとつ
- 記事ページ（読み物）はキャッシュしていない。Ghost への問い合わせが増えたら ISR を検討する。そのとき、purge の対象に記事を足すかどうかも決める。なお ISR を足す前に、Vercel で purge が実キャッシュに届くか（`/api/debug/cache-keys` でキー形式を確認）を先に確かめること。確実なのは時間で自動更新される部分（ISR 60秒）だけ
- 記事本文は Ghost の HTML をそのまま描画している（`v-html`）。編集者のみが書く前提であり、外部の寄稿者を受け入れる前にサニタイズが必要
- Ghost への問い合わせには時間制限を設けていない。Ghost が応答しなくなると記事 API がぶら下がったままになる。ISR を足すときに、あわせて時間制限も足すのがよい
- デバッグ用エンドポイント（`/api/debug/*`）は無認証。本番では保護または削除すること
- サンプル商品・サンプルドロップ・見本画像が入っている。公開前に差し替えること
- `/legal` と `/shipping` は雛形。を埋めるまで公開しないこと
