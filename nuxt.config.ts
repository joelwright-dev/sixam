export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  modules: ['nuxt-auth-utils'],
  ssr: false,
  css: ['~/assets/main.css'],
  devtools: { enabled: false },
  app: { head: { title: 'Sixam', htmlAttrs: { lang: 'en-AU' }, meta: [{ name: 'robots', content: 'noindex' }], link: [{ rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }] } },
  runtimeConfig: {
    adminPassword: '',
    encryptionKey: '',
    anthropicModel: 'claude-sonnet-5-5',
    claudeInputAudPerMtok: '',
    claudeOutputAudPerMtok: '',
    googleClientId: '',
    googleClientSecret: '',
    youtubeApiKey: '',
    session: { maxAge: 60 * 60 * 24 * 7 },
  },
  routeRules: {
    '/**': { headers: { 'X-Frame-Options': 'DENY', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' } },
    '/api/**': { headers: { 'Cache-Control': 'no-store' } },
  },
  nitro: { vercel: { functions: { maxDuration: 300 } } },
})
