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
  <article v-if="product" class="product-small">
    <NuxtLink :to="`/product/${product.id}`">
      <img :src="product.image" :alt="product.name" class="small-image" loading="lazy" />
    </NuxtLink>
    <h4 class="small-title">
      <NuxtLink :to="`/product/${product.id}`">{{ product.name }}</NuxtLink>
    </h4>
    <p class="small-price">
      {{ formatPrice(product.price) }}（税込）
      <span class="small-stock" :class="{ soldout: stockSummary === '売り切れ' }">
        {{ stockSummary }}
      </span>
    </p>
  </article>
</template>

<style scoped>
.product-small {
  grid-column: span 12;
  padding: 0.75rem 0;
  border-bottom: 1px solid #eee;
}
@media (min-width: 640px) {
  .product-small {
    grid-column: span 4;
  }
}
.small-image {
  width: 100%;
  height: auto;
  display: block;
  border-radius: 4px;
  margin-bottom: 0.5rem;
}
.small-title {
  font-size: 0.95rem;
  font-weight: 600;
  margin: 0 0 0.25rem;
  line-height: 1.4;
}
.small-title a {
  color: #1a1a1a;
  text-decoration: none;
}
.small-title a:hover {
  color: #c41e3a;
}
.small-price {
  margin: 0;
  font-size: 0.85rem;
  color: #555;
}
.small-stock {
  margin-left: 0.5rem;
  color: #2e7d32;
}
.small-stock.soldout {
  color: #999;
}
</style>
