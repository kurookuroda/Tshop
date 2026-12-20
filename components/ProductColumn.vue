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
  <article v-if="product" class="product-column">
    <NuxtLink :to="`/product/${product.id}`">
      <img :src="product.image" :alt="product.name" class="column-image" loading="lazy" />
    </NuxtLink>
    <h3 class="column-title">
      <NuxtLink :to="`/product/${product.id}`">{{ product.name }}</NuxtLink>
    </h3>
    <p class="column-price">{{ formatPrice(product.price) }}（税込）</p>
    <p class="column-stock" :class="{ soldout: stockSummary === '売り切れ' }">
      {{ stockSummary }}
    </p>
  </article>
</template>

<style scoped>
.product-column {
  grid-column: span 12;
  padding: 1rem;
  background: #fff;
  border: 1px solid #e0e0e0;
  border-radius: 4px;
}
@media (min-width: 640px) {
  .product-column {
    grid-column: span 6;
  }
}
@media (min-width: 1024px) {
  .product-column {
    grid-column: span 4;
  }
}
.column-image {
  width: 100%;
  height: auto;
  display: block;
  border-radius: 4px;
  margin-bottom: 0.75rem;
}
.column-title {
  font-size: 1.15rem;
  font-weight: 600;
  margin: 0 0 0.5rem;
  line-height: 1.4;
  font-family: 'Noto Serif JP', serif;
}
.column-title a {
  color: #1a1a1a;
  text-decoration: none;
}
.column-title a:hover {
  color: #c41e3a;
}
.column-price {
  margin: 0 0 0.25rem;
  font-weight: 600;
}
.column-stock {
  margin: 0;
  font-size: 0.85rem;
  color: #2e7d32;
}
.column-stock.soldout {
  color: #999;
}
</style>
