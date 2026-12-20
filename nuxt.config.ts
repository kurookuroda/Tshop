// nuxt.config.ts
export default defineNuxtConfig({
  ssr: true,
  nitro: {
    prerender: {
      routes: ['/']
    }
  },
  routeRules: {
    '/drop/**': {
      isr: 60,
      // headers は Nitro の routeRules として実行時に効くが、
      // Nuxt の型定義に含まれておらず typecheck で弾かれる(上流の型の欠け)
      // @ts-expect-error headers is supported by Nitro routeRules at runtime
      headers: {
        'Cache-Control': 'public, max-age=60, stale-while-revalidate=300'
      }
    },
    '/_nuxt/**': {
      // @ts-expect-error headers is supported by Nitro routeRules at runtime
      headers: {
        'Cache-Control': 'public, max-age=31536000, immutable'
      }
    }
  },
  runtimeConfig: {
    ghostUrl: process.env.GHOST_URL || '',
    ghostContentApiKey: process.env.GHOST_CONTENT_API_KEY || '',
    ghostWebhookSecret: process.env.GHOST_WEBHOOK_SECRET || '',
    public: {
      siteName: process.env.SITE_NAME || 'Tシャツ屋（仮）',
      // モックアップ公開用。true のとき REPLACE_ME ガードを外し、
      // 画面にモックアップ表示のバナーを出して購入ボタンを無効にする
      mockup: process.env.MOCKUP === 'true'
    }
  },
  compatibilityDate: '2026-08-27'
})
