<script setup lang="ts">
const siteName = useRuntimeConfig().public.siteName
useHead({ title: `送料・返品 | ${siteName}` })
</script>

<template>
<div class="shipping-page">
<h1>送料・返品</h1>
<p class="todo-note">
※ これは雛形です。の金額・日数を実際の内容に置き換えてから公開してください。
送料の金額は Stripe の Payment Link 側の設定と一致させてください。
</p>

<h2>送料</h2>
<p>
送料は決済ページ（Stripe）で、お住まいの地域に合うものを選んでいただきます。
地域と違う送料を選ばれた場合は、発送前にご連絡することがあります。
</p>
<table class="shipping-table">
<thead>
<tr><th>配送先</th><th>送料（1点あたり）</th><th>発送・到着の目安</th></tr>
</thead>
<tbody>
<tr>
<td>国内</td>
<td></td>
<td></td>
</tr>
<tr>
<td>アジア</td>
<td></td>
<td></td>
</tr>
<tr>
<td>北米</td>
<td></td>
<td></td>
</tr>
<tr>
<td>欧州</td>
<td></td>
<td></td>
</tr>
<tr>
<td>その他</td>
<td></td>
<td></td>
</tr>
</tbody>
</table>
<ul>
<li>海外配送は追跡付きを基本とします。</li>
<li>
海外配送の場合、関税・輸入税等が発生することがあります。
これらは購入者の負担となります。
</li>
<li>
複数点を購入される場合、決済の仕組み上、送料が点数分かかることがあります。
同梱できる場合は、差額の扱いについて。
</li>
</ul>

<h2>返品・交換</h2>
<ul>
<li>不良品・誤配送の場合はにご連絡ください。</li>
<li>お客様都合の返品・サイズ交換は</li>
<li>
海外配送分は、返送の送料が高額になるため、返品の扱いが国内と異なる場合があります。

</li>
</ul>

<h2>問い合わせ</h2>
<p></p>

<p class="back"><NuxtLink to="/">← トップへ戻る</NuxtLink></p>
</div>
</template>

<style scoped>
.shipping-page {
max-width: 760px;
margin: 0 auto;
padding: 1.5rem 1rem 3rem;
line-height: 1.8;
}
.shipping-page h1 {
font-family: 'Noto Serif JP', serif;
font-size: 1.6rem;
}
.shipping-page h2 {
font-family: 'Noto Serif JP', serif;
font-size: 1.2rem;
margin-top: 2rem;
border-bottom: 1px solid #ccc;
padding-bottom: 0.3rem;
}
.todo-note {
background: #fff8e1;
border: 1px solid #e0c97a;
padding: 0.75rem 1rem;
border-radius: 4px;
font-size: 0.9rem;
}
.shipping-table {
width: 100%;
border-collapse: collapse;
margin: 1rem 0;
}
.shipping-table th,
.shipping-table td {
border: 1px solid #ddd;
padding: 0.6rem 0.8rem;
text-align: left;
}
.shipping-table th {
background: #f5f5f5;
}
.back {
margin-top: 2.5rem;
font-size: 0.9rem;
}
</style>
