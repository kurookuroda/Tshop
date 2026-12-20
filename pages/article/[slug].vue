<script setup lang="ts">
import type { GhostPost } from '~/types/drop'

const route = useRoute()
const slug = route.params.slug as string

const { data: article, error } = await useFetch<GhostPost>(
  `/api/article/${encodeURIComponent(slug)}`
)

if (error.value) {
  throw createError({
    statusCode: error.value.statusCode ?? 500,
    statusMessage: error.value.statusMessage ?? 'Failed to load article'
  })
}

const siteName = useRuntimeConfig().public.siteName
useHead(() => ({
  title: article.value ? `${article.value.title} | ${siteName}` : siteName
}))
</script>

<template>
  <div class="article-page">
    <article v-if="article">
      <figure v-if="article.feature_image" class="article-image-wrapper">
        <img :src="article.feature_image" :alt="article.title" class="article-image" />
      </figure>
      <h1 class="article-title">{{ article.title }}</h1>
      <div class="article-meta">
        <time :datetime="article.published_at">{{ article.published_at.slice(0, 10) }}</time>
        <span v-for="author in article.authors" :key="author.slug" class="author">
          {{ author.name }}
        </span>
      </div>
      <!-- 注意: Ghost の html をそのまま描画する。編集者のみが書く前提。
           外部の寄稿者を受け入れる前にサニタイズが必要(README 参照)。 -->
      <div class="article-body" v-html="article.html" />
    </article>
    <p class="back"><NuxtLink to="/">← トップへ戻る</NuxtLink></p>
  </div>
</template>

<style scoped>
.article-page {
  max-width: 720px;
  margin: 0 auto;
  padding: 1.5rem 1rem 3rem;
}
.article-image-wrapper {
  margin: 0 0 1.5rem;
  overflow: hidden;
  border-radius: 4px;
}
.article-image {
  width: 100%;
  height: auto;
  display: block;
}
.article-title {
  font-family: 'Noto Serif JP', serif;
  font-size: 1.9rem;
  line-height: 1.35;
  margin: 0 0 0.75rem;
  color: #1a1a1a;
}
.article-meta {
  display: flex;
  gap: 0.75rem;
  font-size: 0.85rem;
  color: #666;
  margin-bottom: 1.5rem;
}
.author::before {
  content: '✎ ';
}
.article-body {
  line-height: 1.9;
  color: #333;
}
.article-body :deep(p) {
  margin: 0 0 1rem;
}
.article-body :deep(img) {
  max-width: 100%;
  height: auto;
}
.article-body :deep(h2),
.article-body :deep(h3) {
  font-family: 'Noto Serif JP', serif;
  margin: 1.75rem 0 0.75rem;
}
.back {
  margin-top: 2.5rem;
  font-size: 0.9rem;
}
</style>
