<script setup lang="ts">
const { list, id, data, notice, pick, start, act } = useNiche()
const route = useRoute()
const { clear } = useUserSession()
const adding = ref(false)
const name = ref('')
const failed = ref('')

onMounted(async () => {
  if (data.value) return
  try { await start() }
  catch (e) { failed.value = (e as { data?: { message?: string } }).data?.message ?? 'The panel could not load. Check the database connection.' }
})
watch(() => route.path, () => { notice.value = null })

const inbox = computed(() => data.value?.topics.filter(t => t.status === 'inbox').length ?? 0)
const making = computed(() => data.value ? data.value.topics.filter(t => t.status === 'approved').length + data.value.videos.filter(v => v.status === 'making').length : 0)

async function choose(event: Event) {
  const value = (event.target as HTMLSelectElement).value
  if (value === 'new') { adding.value = true; (event.target as HTMLSelectElement).value = String(id.value); return }
  await act(() => pick(Number(value)))
  if (route.path.startsWith('/video')) await navigateTo('/')
}
async function add() {
  const made = await act(() => $fetch('/api/niches', { method: 'POST', body: { name: name.value } }))
  if (!made) return
  adding.value = false; name.value = ''
  list.value = await $fetch('/api/niches')
  await pick(made.id)
  await navigateTo('/settings')
}
async function leave() { await $fetch('/api/logout', { method: 'POST' }); await clear(); data.value = null; await navigateTo('/login') }
</script>

<template>
  <div class="shell">
    <header>
      <div class="bar">
        <select v-if="list.length" :value="id" aria-label="Niche" @change="choose">
          <option v-for="n in list" :key="n.id" :value="n.id">{{ n.name }}</option>
          <option value="new">Add a niche…</option>
        </select>
        <nav aria-label="Main">
          <NuxtLink to="/">Topics <b v-if="inbox">{{ inbox }}</b></NuxtLink>
          <NuxtLink to="/making" :class="{ on: route.path.startsWith('/video') }">Making <b v-if="making">{{ making }}</b></NuxtLink>
          <NuxtLink to="/results">Results</NuxtLink>
          <NuxtLink to="/settings">Settings</NuxtLink>
        </nav>
        <button class="plain" @click="leave">Sign out</button>
      </div>
    </header>
    <main>
      <form v-if="adding" class="panel row" @submit.prevent="add">
        <input v-model="name" aria-label="Niche name" placeholder="Niche name" required style="flex: 1; min-width: 200px">
        <button class="main">Add niche</button><button type="button" class="plain" @click="adding = false">Cancel</button>
      </form>
      <p v-if="notice" class="notice" :class="{ bad: notice.bad }" role="status">{{ notice.text }}</p>
      <p v-if="failed" class="empty bad">{{ failed }}</p>
      <slot v-else-if="data" />
      <p v-else class="quiet">Loading…</p>
    </main>
  </div>
</template>

<style scoped>
header { background: var(--panel); border-bottom: 1px solid var(--line) }
.bar { max-width: 1080px; margin: auto; padding: 10px 20px; display: flex; flex-wrap: wrap; gap: 8px 20px; align-items: center }
.bar select { width: auto; max-width: 280px; font-weight: 600 }
nav { display: flex; gap: 4px; flex: 1; overflow-x: auto }
nav a { text-decoration: none; padding: 8px 12px; border-radius: 6px; color: var(--quiet); white-space: nowrap }
nav a.router-link-exact-active, nav a.on { color: var(--ink); background: var(--page); font-weight: 600 }
nav b { font-size: 12px; background: var(--mark); color: var(--mark-ink); border-radius: 9px; padding: 1px 7px; margin-left: 4px }
@media (max-width: 700px) {
  .bar { justify-content: space-between }
  .bar select { max-width: 240px }
  nav { order: 3; flex: 1 0 100%; justify-content: space-between }
  nav a { padding: 8px }
}
main { max-width: 1080px; margin: auto; padding: 28px 20px 80px; display: grid; gap: 20px; grid-template-columns: minmax(0, 1fr) }
.notice { padding: 10px 14px; border: 1px solid var(--line); border-radius: 6px; background: var(--panel) }
</style>
