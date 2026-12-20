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

- `/` ― 最新ドロップ＋商品一覧＋バックナンバー（prerender。再デプロイまで更新されない）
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
npm run typecheck # nuxi typecheck (vue-tsc)
```

Ghost 未接続で動作確認する場合:

```bash
MOCK_GHOST=true npm run dev
```

本番接続は `.env.example` を `.env` にコピーして記入する
（`GHOST_URL`、`GHOST_CONTENT_API_KEY`、`GHOST_WEBHOOK_SECRET`、`SITE_NAME`）。

- Ghost が未設定・障害・タイムアウト（5秒）のとき、トップとドロップページは
  読み物だけ省いて商品を表示する。記事ページ自体はエラーになる
- 初回公開は Ghost 無しで始めて、後から足してもよい。その場合に要る環境変数は
  `SITE_NAME` と `GHOST_WEBHOOK_SECRET`（Webhook の口自体はあるため、本番では
  シークレットを設定しておく。Ghost を足すときに `GHOST_URL` と
  `GHOST_CONTENT_API_KEY` を追加する）
- `GHOST_WEBHOOK_SECRET` は本番では必須。未設定のまま本番で Webhook を受けると
  設定エラー（500）で閉じる（無認証でキャッシュ破棄させないため）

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
- **価格は二重管理**になる。`products.json` の `price`（表示価格）と Stripe 側 Payment Link の金額は手動で揃える運用で、食い違っても自動では検知できない。公開前に必ず確認すること:
  - [ ] サイズごとに、Payment Link の金額が `price` と一致している
  - [ ] 送料レートが `/shipping` の金額表と一致している
  - [ ] 支払い件数上限がそのサイズの在庫数になっている
  - [ ] テスト決済（Stripe のテストモード、または少額の実決済）で表示価格と請求額が合っている
  - 価格を変えるときは、Stripe 側のリンクを作り直すか金額を直し、`products.json` と両方を同じタイミングで更新する。返金しても元の決済手数料は戻らないので、金額違いの返金は手数料分が持ち出しになる
- サンプルの `https://buy.stripe.com/REPLACE_ME` が残ったまま本番ビルド／起動すると、
  商品とサイズを名指ししたエラーで止まる（差し替え忘れ防止。意図した挙動）。
  判定は「development / test 以外はすべて本番扱い」なので、ローカルの
  `nuxt build` / `preview` や、サンプルのままのステージング環境でも止まる。
  プレビュー環境を作る場合は、先に決済リンクを実物へ差し替えること。
  モックアップとして公開したいだけなら、環境変数 `MOCKUP=true` でガードを外せる。
  その場合、画面上部に「モックアップ表示中」のバナーが出て購入ボタンは無効になる。
  本販売を始めるときは `MOCKUP` を外すこと（ガードが戻る）

## ドロップの足し方

`data/drops/<id>.json` を作り、`lib/shopData.ts` へ import と登録を1行ずつ足す
（データはビルド時に取り込むため。登録し忘れるとそのドロップは表示されない）。
ID は小文字英数字とハイフンの slug（`vol-01`、`2026-winter` など。月次でなくてよい）。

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

- `publishedAt` は `YYYY-MM-DD` 形式で、実在する日付でなければならない
  （`2027-1-5` や `2027-02-30` は検証エラー）。一覧の並び順はこの日付の新しい順
- **未来日付のドロップもそのまま表示され、最新として扱われる**（現在の仕様）。
  発売前に仕込む場合は、公開したい日まで登録しないこと
- 記事 slug は記事ページの URL と同じ文字種制限（文字・数字・ハイフン・アンダースコア）。
  形式が不正な slug は検証エラーになる
- 検証に失敗したドロップは、一覧とトップから警告ログを出して外される
  （1件の書き間違いでサイト全体を落とさないため）。そのドロップを直接開くとエラーになる

## Payment Links の運用

- リンクは**サイズごとに1本**作る
- リンクの**支払い件数上限＝そのサイズの在庫数**に設定する。これが二重販売の防波堤
- 注意: 上限は「完了したセッション数」で数える。コンビニ払いの未払い分が枠を食うことがあるので、運用で様子を見て調整する
- **住所収集**をリンク側で有効化し、対応する国だけを許可する
- **送料レート**をリンク側に複数設定する（国内一律、海外はアジア／北米／欧州／その他などの地域別定額。海外は追跡付きが基本）。購入者が地域に合うものを選ぶ形になるので、`/shipping` の金額表と一致させる
- カードに加えて PayPay・コンビニ払いを有効化する（新規層向け）
- 支払い完了後の戻り先に、このサイトの `/thanks`（お礼と発送目安のページ）を指定する
- 通貨は円建てのまま（海外カードでも円で決済される）
- 手数料の目安（2026-11-27 公式料金で確認）: カード 3.6%、コンビニ 3.6%（最低120円）、PayPay 3.98%。初期費用・月額なし。返金しても元の手数料は戻らない

## 在庫の運用

1. 売れたら Stripe から通知メールが来る
2. 在庫管理からその分を引く
3. 残数表示が変わる場合だけ `data/products.json` を直して push する（データはビルド時に取り込まれるので、反映には再デプロイが要る）
4. 発送したら、Stripe 側に発送済みを記録する

商品数が少ないうちはこの手作業で回る。
「売り切れ管理が痛くなった」時点が、Shopify（案B）へ移る合図。

## Cloudflare Pages へデプロイする

Vercel の代わりに Cloudflare Pages でも公開できる（無料枠で商用利用可）。

1. Cloudflare アカウントを作り、Workers & Pages から GitHub リポジトリをつなぐ
2. ビルド設定: ビルドコマンド `npm run build`、出力ディレクトリ `dist`
3. 環境変数を設定する
   - `NITRO_PRESET=cloudflare-pages`（必須。これでサーバー部分が Cloudflare 用に変換される）
   - `MOCKUP=true`（モックアップ公開の間。本販売では外す）
   - `SITE_NAME`（店名）
   - `GHOST_WEBHOOK_SECRET`（本番必須。適当な長いランダム文字列）
   - Ghost を使うときは `GHOST_URL` と `GHOST_CONTENT_API_KEY` も
4. 互換フラグ `nodejs_compat` は `wrangler.toml` に設定済み
   （Webhook の署名検証が `node:crypto` を使うため必要）
5. デプロイ後、トップ・商品ページ・`/thanks` が表示されるか確認する

注意:

- ISR は Vercel の仕組みなので Cloudflare では効かない。ドロップページは
  Cache-Control ヘッダーによる CDN キャッシュが代わりになる
- Webhook のキャッシュ破棄は Cloudflare ではさらに当てにできない
  （保存先が実行環境ごとのメモリ）。反映はキャッシュ切れと再デプロイに頼る
- 手元で確認する場合: `MOCKUP=true NITRO_PRESET=cloudflare-pages npm run build`
  のあと `npx wrangler pages dev dist` でプレビューできる

## 既知の制約

- **カートが無い**ので、複数点買うと送料が点数分かかる。対策は、セット商品のリンクを別に作るか、同梱分の送料を後で返金するか。複数点購入が増えてきたら案Bへ移る合図のひとつ
- ドロップと商品のデータはビルド時に取り込まれる。データ変更の反映には再デプロイが要る（実行時にファイルを読まないので、デプロイ先でデータが欠けることはない）
- トップページ `/` は prerender なので、push しても再デプロイが終わるまで在庫ラベルや一覧は更新されない。「ISR 60秒で反映」が当てはまるのはドロップページ（`/drop/**`）だけ
- 記事ページ（読み物）はキャッシュしていない。Ghost への問い合わせが増えたら ISR を検討する。そのとき、purge の対象に記事を足すかどうかも決める。なお ISR を足す前に、Vercel で purge が実キャッシュに届くかを先に確かめること。確実なのは時間で自動更新される部分（ISR 60秒）だけ。Webhook の purge は補助と位置づける
- 記事本文は Ghost の HTML をそのまま描画している（`v-html` は `pages/article/[slug].vue` と `components/ArticleLead.vue` の2箇所）。編集者のみが書く前提であり、外部の寄稿者を受け入れる前にサニタイズが必要
- Ghost への問い合わせには5秒の時間制限がある。Ghost が落ちている間、トップとドロップは読み物なしで表示され、記事ページはエラーになる
- サンプル商品・サンプルドロップ・見本画像が入っている。公開前に差し替えること。`REPLACE_ME` の決済リンクが残っていると本番ビルドがエラーで止まる
- `/legal` と `/shipping` は雛形。を埋めるまで公開しないこと
