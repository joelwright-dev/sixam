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
  <form class="login stack" @submit.prevent="go">
    <h1>Content engine</h1>
    <label class="field">Password <input v-model="password" type="password" autocomplete="current-password" required autofocus></label>
    <p v-if="error" class="bad" role="alert">{{ error }}</p>
    <button class="main" :disabled="busy">Sign in</button>
  </form>
</template>

<style scoped>.login { max-width: 320px; margin: 22vh auto 0; padding: 0 20px }</style>
