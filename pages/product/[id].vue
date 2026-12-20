<script setup lang="ts">
import type { Product } from '~/types/drop'
import { formatPrice } from '~/lib/formatPrice'

const route = useRoute()
const productId = route.params.id as string

const { data: product, error } = await useFetch<Product>(
  `/api/product/${encodeURIComponent(productId)}`
)

if (error.value) {
  throw createError({
    statusCode: error.value.statusCode ?? 500,
    statusMessage: error.value.statusMessage ?? 'Failed to load product'
  })
}

const siteName = useRuntimeConfig().public.siteName
const mockup = useRuntimeConfig().public.mockup
useHead(() => ({
  title: product.value ? `${product.value.name} | ${siteName}` : siteName
}))
</script>

<template>
  <div class="product-page">
    <article v-if="product">
      <div class="product-main">
        <img :src="product.image" :alt="product.name" class="product-image" />
        <div class="product-info">
          <h1 class="product-title">{{ product.name }}</h1>
          <p class="product-price">{{ formatPrice(product.price) }}（税込・送料別）</p>

          <h2 class="sizes-heading">サイズを選んで購入</h2>
          <ul class="size-list">
            <li v-for="size in product.sizes" :key="size.size" class="size-row">
              <span class="size-name">{{ size.size }}</span>
              <span
                class="size-stock"
                :class="{ soldout: size.stockLabel === '売り切れ' }"
              >
                {{ size.stockLabel }}
              </span>
              <button
                v-if="mockup"
                type="button"
                class="buy-button disabled"
                disabled
              >
                モックアップ
              </button>
              <a
                v-else-if="size.paymentLink"
                :href="size.paymentLink"
                class="buy-button"
                rel="noopener noreferrer"
              >
                購入する
              </a>
              <button v-else type="button" class="buy-button disabled" disabled>
                購入できません
              </button>
            </li>
          </ul>
          <p class="buy-note">
            購入ボタンから Stripe の決済ページへ移動します。送料は決済ページで
            お住まいの地域に合うものを選んでください。詳しくは
            <NuxtLink to="/shipping">送料・返品</NuxtLink> をご覧ください。
          </p>

          <p v-if="product.storySlug" class="story-link">
            <NuxtLink :to="`/article/${product.storySlug}`">
              このデザインの読み物へ
            </NuxtLink>
          </p>
        </div>
      </div>
    </article>
    <p class="back"><NuxtLink to="/">← トップへ戻る</NuxtLink></p>
  </div>
</template>

<style scoped>
.product-page {
  max-width: 960px;
  margin: 0 auto;
  padding: 1.5rem 1rem 3rem;
}
.product-main {
  display: grid;
  grid-template-columns: 1fr;
  gap: 2rem;
}
@media (min-width: 768px) {
  .product-main {
    grid-template-columns: 1fr 1fr;
  }
}
.product-image {
  width: 100%;
  height: auto;
  display: block;
  border-radius: 4px;
}
.product-title {
  font-family: 'Noto Serif JP', serif;
  font-size: 1.8rem;
  margin: 0 0 0.5rem;
}
.product-price {
  font-size: 1.3rem;
  font-weight: 600;
  margin: 0 0 1.5rem;
}
.sizes-heading {
  font-size: 1rem;
  margin: 0 0 0.75rem;
}
.size-list {
  list-style: none;
  padding: 0;
  margin: 0 0 1rem;
}
.size-row {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 0.6rem 0;
  border-bottom: 1px solid #eee;
}
.size-name {
  font-weight: 700;
  min-width: 3rem;
}
.size-stock {
  color: #2e7d32;
  min-width: 6rem;
}
.size-stock.soldout {
  color: #999;
}
.buy-button {
  margin-left: auto;
  padding: 0.55rem 1.3rem;
  background: #1a1a1a;
  color: #fff;
  text-decoration: none;
  border: none;
  border-radius: 4px;
  font-size: 0.95rem;
  cursor: pointer;
}
.buy-button.disabled {
  background: #ccc;
  cursor: not-allowed;
}
.buy-note {
  font-size: 0.85rem;
  color: #666;
  line-height: 1.7;
}
.story-link {
  margin-top: 1.5rem;
}
.back {
  margin-top: 2.5rem;
  font-size: 0.9rem;
}
</style>
