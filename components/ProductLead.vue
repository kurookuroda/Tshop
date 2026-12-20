<script setup lang="ts">
import type { MergedDropItem } from '~/types/drop'
import { formatPrice } from '~/lib/formatPrice'

const props = defineProps<{
  item: MergedDropItem
}>()

const product = computed(() => props.item.product)
const stockSummary = computed(() => {
  if (!product.value) return ''
  if (product.value.sizes.every((s) => s.stockLabel === '売り切れ')) return '売り切れ'
  if (product.value.sizes.some((s) => s.stockLabel === '残りわずか')) return '残りわずか'
  return '在庫あり'
})
</script>

<template>
  <article v-if="product" class="product-lead">
    <NuxtLink :to="`/product/${product.id}`" class="lead-image-link">
      <img :src="product.image" :alt="product.name" class="lead-image" loading="eager" />
    </NuxtLink>
    <div class="lead-content">
      <h2 class="lead-title">
        <NuxtLink :to="`/product/${product.id}`">{{ product.name }}</NuxtLink>
      </h2>
      <p class="lead-price">{{ formatPrice(product.price) }}（税込）</p>
      <p class="lead-stock" :class="{ soldout: stockSummary === '売り切れ' }">
        {{ stockSummary }}
      </p>
      <p class="lead-sizes">
        サイズ: {{ product.sizes.map((s) => s.size).join(' / ') }}
      </p>
      <NuxtLink :to="`/product/${product.id}`" class="lead-buy">商品を見る</NuxtLink>
    </div>
  </article>
</template>

<style scoped>
.product-lead {
  grid-column: span 12;
  display: grid;
  grid-template-columns: 1fr;
  gap: 1.5rem;
  padding: 1.5rem;
  background: #fff;
  border: 1px solid #e0e0e0;
  border-radius: 4px;
}
@media (min-width: 768px) {
  .product-lead {
    grid-template-columns: 1fr 1fr;
  }
}
.lead-image {
  width: 100%;
  height: auto;
  display: block;
  border-radius: 4px;
}
.lead-title {
  font-size: 1.75rem;
  font-weight: 700;
  margin: 0 0 0.75rem;
  line-height: 1.3;
  font-family: 'Noto Serif JP', serif;
}
.lead-title a {
  color: #1a1a1a;
  text-decoration: none;
}
.lead-title a:hover {
  color: #c41e3a;
}
.lead-price {
  font-size: 1.25rem;
  font-weight: 600;
  margin: 0 0 0.5rem;
}
.lead-stock {
  margin: 0 0 0.5rem;
  color: #2e7d32;
}
.lead-stock.soldout {
  color: #999;
}
.lead-sizes {
  margin: 0 0 1rem;
  color: #666;
  font-size: 0.9rem;
}
.lead-buy {
  display: inline-block;
  padding: 0.6rem 1.4rem;
  background: #1a1a1a;
  color: #fff;
  text-decoration: none;
  border-radius: 4px;
}
</style>
