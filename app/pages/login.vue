<script setup lang="ts">
definePageMeta({ layout: 'bare' })
const password = ref('')
const error = ref('')
const busy = ref(false)
async function go() {
  busy.value = true; error.value = ''
  try {
    await $fetch('/api/login', { method: 'POST', body: { password: password.value } })
    await useUserSession().fetch()
    await navigateTo('/')
  }
  catch (e) { error.value = (e as { data?: { message?: string } }).data?.message ?? 'Could not sign in' }
  finally { busy.value = false }
}
</script>

<template>
  <form class="login panel stack" @submit.prevent="go">
    <div class="crest"><Mosaic name="sun" :size="112" /><h1>Sixam</h1></div>
    <label class="field">Password <input v-model="password" type="password" autocomplete="current-password" required autofocus></label>
    <p v-if="error" class="bad" role="alert">{{ error }}</p>
    <button class="main" :disabled="busy">Sign in</button>
  </form>
</template>

<style scoped>
.login { position: relative; overflow: hidden; max-width: 360px; margin: 14vh auto 0; padding: 40px 28px 30px; box-shadow: inset 0 1px 0 #ffffff0d, 0 0 80px #e2b23322, 0 20px 60px #000000aa }
.login::before { content: ''; position: absolute; inset: 0 0 auto 0; height: 6px; background: var(--tesserae) }
.crest { display: grid; gap: 16px; justify-items: center }
.crest :deep(svg) { box-shadow: 0 0 40px #e2b23366; border-radius: 8px }
.crest h1 { font-size: 44px; letter-spacing: .08em; padding-inline: .08em }
</style>
