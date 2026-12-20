<script setup lang="ts">
import type { Component } from 'vue'
import type { MergedDropItem } from '~/types/drop'
import ArticleLead from './ArticleLead.vue'
import ArticleColumn from './ArticleColumn.vue'
import ArticleSmall from './ArticleSmall.vue'
import ProductLead from './ProductLead.vue'
import ProductColumn from './ProductColumn.vue'
import ProductSmall from './ProductSmall.vue'
import AdPlaceholder from './AdPlaceholder.vue'
import IndexPlaceholder from './IndexPlaceholder.vue'

const props = defineProps<{
  items: MergedDropItem[]
}>()

// 文字列名ではなく、実際にimportしたコンポーネント定義をマップする。
// Nuxtのコンポーネント自動インポートは <component :is="文字列"> のような
// 動的参照を解決できない(テンプレート内の静的タグしか検出しないため)。
// 明示的にimportし、コンポーネントオブジェクトそのものをマップの値にすることで
// 実行時にも確実に解決できるようにする。
const articleMap: Record<string, Component> = {
  lead: ArticleLead,
  column: ArticleColumn,
  small: ArticleSmall
}
const productMap: Record<string, Component> = {
  lead: ProductLead,
  column: ProductColumn,
  small: ProductSmall
}
const futureMap: Record<string, Component> = {
  ad: AdPlaceholder,
  index: IndexPlaceholder
}

function resolveComponent(item: MergedDropItem): Component {
  if (item.type === 'article') {
    return articleMap[item.layout ?? 'column'] ?? ArticleColumn
  }
  if (item.type === 'product') {
    return productMap[item.layout ?? 'column'] ?? ProductColumn
  }
  return futureMap[item.type] ?? ArticleColumn
}
</script>

<template>
  <div class="page-renderer">
    <component
      :is="resolveComponent(item)"
      v-for="(item, index) in items"
      :key="index"
      :item="item"
    />
  </div>
</template>

<style scoped>
.page-renderer {
  display: grid;
  grid-template-columns: repeat(12, 1fr);
  gap: 1rem;
  align-items: start;
}
</style>
