<script setup lang="ts">
const mockup = useRuntimeConfig().public.mockup
</script>

<template>
  <div>
    <div v-if="mockup" class="mockup-banner">
      モックアップ表示中です。商品・価格は見本で、購入はできません。
    </div>
    <NuxtPage />
  </div>
</template>

<style scoped>
.mockup-banner {
  background: #333;
  color: #fff;
  text-align: center;
  padding: 0.6rem 1rem;
  font-size: 0.9rem;
}
</style>
