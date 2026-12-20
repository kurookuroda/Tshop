<script setup lang="ts">
import type { DropMeta, MergedDrop, Product } from '~/types/drop'
import { formatPrice } from '~/lib/formatPrice'

interface HomeData {
  drops: DropMeta[]
  latest: MergedDrop | null
  products: Product[]
}

const { data, error } = await useFetch<HomeData>('/api/home')

if (error.value) {
  throw createError({
    statusCode: error.value.statusCode ?? 500,
    statusMessage: error.value.statusMessage ?? 'Failed to load shop'
  })
}

const latestPages = computed(() => {
  if (!data.value?.latest) return []
  return Object.entries(data.value.latest.pages)
    .sort(([a], [b]) => Number(a) - Number(b))
    .map(([pageNum, items]) => ({ pageNum, items }))
})

const siteName = useRuntimeConfig().public.siteName
useHead({ title: siteName })
</script>

<template>
  <div class="home">
    <header class="shop-header">
      <h1>{{ siteName }}</h1>
      <nav class="shop-nav">
        <NuxtLink to="/shipping">送料・返品</NuxtLink>
        <NuxtLink to="/legal">特定商取引法に基づく表示</NuxtLink>
      </nav>
    </header>

    <section v-if="data?.latest" class="latest-drop">
      <h2 class="section-title">
        最新ドロップ:
        <NuxtLink :to="`/drop/${data.latest.id}`">{{ data.latest.title }}</NuxtLink>
        <time class="drop-date" :datetime="data.latest.publishedAt">
          {{ data.latest.publishedAt }}
        </time>
      </h2>
      <section
        v-for="{ pageNum, items } in latestPages"
        :key="pageNum"
        class="page-section"
      >
        <h3 class="page-heading">{{ pageNum }}面</h3>
        <PageRenderer :items="items" />
      </section>
    </section>

    <section class="all-products">
      <h2 class="section-title">商品一覧</h2>
      <ul class="product-list">
        <li v-for="product in data?.products" :key="product.id">
          <NuxtLink :to="`/product/${product.id}`">
            <img :src="product.image" :alt="product.name" class="product-thumb" />
            <span class="product-name">{{ product.name }}</span>
            <span class="product-price">{{ formatPrice(product.price) }}（税込）</span>
          </NuxtLink>
        </li>
      </ul>
    </section>

    <section class="back-numbers">
      <h2 class="section-title">バックナンバー</h2>
      <ul class="drop-list">
        <li v-for="drop in data?.drops" :key="drop.id">
          <NuxtLink :to="`/drop/${drop.id}`">{{ drop.title }}</NuxtLink>
          <time :datetime="drop.publishedAt">{{ drop.publishedAt }}</time>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.home {
  max-width: 1200px;
  margin: 0 auto;
  padding: 1rem;
}
.shop-header {
  border-bottom: 3px double #333;
  padding-bottom: 1rem;
  margin-bottom: 1.5rem;
}
.shop-header h1 {
  font-family: 'Noto Serif JP', serif;
  font-size: 2.2rem;
  margin: 0 0 0.5rem;
}
.shop-nav {
  display: flex;
  gap: 1rem;
  font-size: 0.9rem;
}
.section-title {
  font-family: 'Noto Serif JP', serif;
  font-size: 1.4rem;
  border-bottom: 2px solid #333;
  padding-bottom: 0.4rem;
}
.drop-date {
  font-size: 0.9rem;
  color: #666;
  margin-left: 0.75rem;
}
.page-section {
  margin-bottom: 2.5rem;
}
.page-heading {
  font-size: 1.1rem;
  border-bottom: 1px solid #ccc;
  padding-bottom: 0.3rem;
}
.product-list {
  list-style: none;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 1rem;
}
.product-list a {
  color: #1a1a1a;
  text-decoration: none;
  display: block;
}
.product-thumb {
  width: 100%;
  height: auto;
  display: block;
  border-radius: 4px;
  margin-bottom: 0.5rem;
}
.product-name {
  display: block;
  font-weight: 600;
}
.product-price {
  display: block;
  color: #555;
}
.drop-list {
  line-height: 2;
}
.drop-list time {
  margin-left: 0.75rem;
  color: #888;
  font-size: 0.85rem;
}
</style>
