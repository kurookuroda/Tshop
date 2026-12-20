<script setup lang="ts">
const siteName = useRuntimeConfig().public.siteName
useHead({ title: `ご注文ありがとうございました | ${siteName}`})
</script>

<template>
<div class="thanks-page">
<h1>ご注文ありがとうございました</h1>
<p>
決済が完了しました。確認メールが Stripe から届きますので、
内容をご確認ください。コンビニ払いの場合は、払込票の期限内にお支払いください。
お支払いの確認が取れてから発送します。
</p>
<h2>発送の目安</h2>
<p class="todo-note">
※ これは雛形です。の項目を実際の内容に置き換えてから公開してください。
</p>
<ul>
<li>国内: </li>
<li>海外: </li>
</ul>
<p>
発送したら、追跡番号をメールでお知らせします。
送料と返品の決まりは <NuxtLink to="/shipping">送料・返品</NuxtLink> をご覧ください。
</p>
<h2>お問い合わせ</h2>
<p></p>
<p class="back"><NuxtLink to="/">← トップへ戻る</NuxtLink></p>
</div>
</template>

<style scoped>
.thanks-page {
max-width: 760px;
margin: 0 auto;
padding: 1.5rem 1rem 3rem;
line-height: 1.8;
}
.thanks-page h1 {
font-family: 'Noto Serif JP', serif;
font-size: 1.6rem;
}
.thanks-page h2 {
font-family: 'Noto Serif JP', serif;
font-size: 1.2rem;
margin-top: 2rem;
}
.todo-note {
background: #fff8e1;
border: 1px solid #e0c97a;
padding: 0.75rem 1rem;
border-radius: 4px;
font-size: 0.9rem;
}
.back {
margin-top: 2.5rem;
font-size: 0.9rem;
}
</style>
