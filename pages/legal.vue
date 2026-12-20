<script setup lang="ts">
const siteName = useRuntimeConfig().public.siteName
useHead({ title: `特定商取引法に基づく表示 | ${siteName}` })
</script>

<template>
<div class="legal-page">
<h1>特定商取引法に基づく表示</h1>
<p class="todo-note">
※ これは雛形です。の項目を実際の内容に置き換えてから公開してください。
</p>
<table class="legal-table">
<tbody>
<tr>
<th>販売事業者</th>
<td></td>
</tr>
<tr>
<th>運営責任者</th>
<td></td>
</tr>
<tr>
<th>所在地</th>
<td></td>
</tr>
<tr>
<th>電話番号</th>
<td></td>
</tr>
<tr>
<th>メールアドレス</th>
<td></td>
</tr>
<tr>
<th>販売価格</th>
<td>各商品ページに税込価格を表示します。送料は別途かかります。</td>
</tr>
<tr>
<th>商品代金以外の必要料金</th>
<td>
送料（<NuxtLink to="/shipping">送料・返品</NuxtLink>参照）。
海外配送の場合は、関税・輸入税等が購入者の負担となることがあります。
</td>
</tr>
<tr>
<th>支払方法</th>
<td>
クレジットカード、PayPay、コンビニ払い（Stripe の決済ページにて）。

</td>
</tr>
<tr>
<th>支払時期</th>
<td>注文確定時（コンビニ払いは、発行された払込票の期限内）</td>
</tr>
<tr>
<th>商品の引渡時期</th>
<td></td>
</tr>
<tr>
<th>返品・交換</th>
<td>

</td>
</tr>
</tbody>
</table>
<p class="back"><NuxtLink to="/">← トップへ戻る</NuxtLink></p>
</div>
</template>

<style scoped>
.legal-page {
max-width: 760px;
margin: 0 auto;
padding: 1.5rem 1rem 3rem;
}
.legal-page h1 {
font-family: 'Noto Serif JP', serif;
font-size: 1.6rem;
}
.todo-note {
background: #fff8e1;
border: 1px solid #e0c97a;
padding: 0.75rem 1rem;
border-radius: 4px;
font-size: 0.9rem;
}
.legal-table {
width: 100%;
border-collapse: collapse;
margin-top: 1.5rem;
}
.legal-table th,
.legal-table td {
border: 1px solid #ddd;
padding: 0.75rem 1rem;
text-align: left;
vertical-align: top;
line-height: 1.7;
}
.legal-table th {
background: #f5f5f5;
width: 12rem;
font-weight: 600;
}
.back {
margin-top: 2.5rem;
font-size: 0.9rem;
}
</style>
