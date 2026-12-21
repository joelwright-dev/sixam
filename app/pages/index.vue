<script setup lang="ts">
const { id, data, act, notice } = useNiche()
const busy = ref('')
const working = ref(new Set<number>())
const rejecting = ref<number | null>(null)
const reason = ref('')
const title = ref('')
const show = ref<'inbox' | 'rejected'>('inbox')
const items = computed(() => data.value!.topics.filter(t => t.status === show.value))

async function run(key: string, fn: () => Promise<unknown>) { busy.value = key; await fn(); busy.value = '' }
const find = () => run('find', () => act(() => $fetch(`/api/niches/${id.value}/find`, { method: 'POST' }), r => `${r.added} new topic${r.added === 1 ? '' : 's'}${r.errors.length ? `. ${r.errors.length} source${r.errors.length === 1 ? '' : 's'} failed: ${r.errors[0]}` : ''}`))
const ideas = () => run('ideas', () => act(() => $fetch(`/api/niches/${id.value}/ideas`, { method: 'POST' }), r => `${r.added} new ideas`))
const add = () => run('add', async () => { if (await act(() => $fetch(`/api/niches/${id.value}/topics`, { method: 'POST', body: { title: title.value } }))) title.value = '' })

/** Approval returns quickly; scoring and options follow by themselves. */
async function approve(topic: Topic) {
  working.value.add(topic.id)
  const ok = await act(() => $fetch(`/api/topics/${topic.id}/approve`, { method: 'POST' }), 'Approved. It is now in Making')
  if (ok && data.value!.setup.claude) {
    notice.value = { text: `Making options for “${topic.title}”`, bad: false }
    await act(() => $fetch(`/api/topics/${topic.id}/options`, { method: 'POST' }), `Options ready for “${topic.title}”`)
  }
  working.value.delete(topic.id)
}
async function reject(topic: Topic) {
  await act(() => $fetch(`/api/topics/${topic.id}/reject`, { method: 'POST', body: { reason: reason.value } }))
  rejecting.value = null; reason.value = ''
}
const n = (v: number) => v.toLocaleString('en-AU')
</script>

<template>
  <div class="between">
    <h1>{{ show === 'inbox' ? 'Topics to approve' : 'Rejected topics' }}</h1>
    <div class="row">
      <button :disabled="!!busy" @click="find">{{ busy === 'find' ? 'Looking…' : 'Find topics' }}</button>
      <button :disabled="!!busy || !data!.setup.claude" :title="data!.setup.claude ? '' : 'Needs a Claude API key'" @click="ideas">{{ busy === 'ideas' ? 'Thinking…' : 'Suggest evergreen ideas' }}</button>
    </div>
  </div>
  <form class="row" @submit.prevent="add">
    <input v-model="title" aria-label="Your own topic" placeholder="Add your own topic" required minlength="3" style="flex: 1; min-width: 200px">
    <button :disabled="!!busy">Add</button>
  </form>

  <ul v-if="items.length" class="list">
    <li v-for="t in items" :key="t.id" class="topic">
      <div class="tight">
        <h3>{{ t.title }}</h3>
        <p v-if="t.summary" class="quiet">{{ t.summary }}</p>
        <p class="small quiet">
          <a v-if="t.url" :href="t.url" target="_blank" rel="noopener noreferrer">{{ t.origin }}</a><span v-else>{{ t.origin }}</span>
          <span v-if="t.evidence.views"> · {{ n(t.evidence.views) }} views in {{ t.evidence.ageDays }} days, from {{ n(t.evidence.subscribers ?? 0) }} subscribers</span>
          <span v-if="t.rejectReason"> · Rejected: {{ t.rejectReason }}</span>
        </p>
      </div>
      <form v-if="rejecting === t.id" class="row" @submit.prevent="reject(t)">
        <input v-model="reason" aria-label="Why reject it" placeholder="Why? (optional)" autofocus style="width: 200px">
        <button>Reject</button><button type="button" class="plain" @click="rejecting = null">Cancel</button>
      </form>
      <div v-else class="row">
        <button class="main" :disabled="working.has(t.id)" @click="approve(t)">{{ working.has(t.id) ? 'Working…' : 'Approve' }}</button>
        <button v-if="t.status === 'inbox'" :disabled="working.has(t.id)" @click="rejecting = t.id; reason = ''">Reject</button>
      </div>
    </li>
  </ul>
  <p v-else class="empty">{{ show === 'inbox' ? 'Nothing waiting. Find topics, or add your own.' : 'Nothing rejected yet.' }}</p>
  <div><button class="plain" @click="show = show === 'inbox' ? 'rejected' : 'inbox'">{{ show === 'inbox' ? 'Show rejected topics' : 'Back to topics to approve' }}</button></div>
</template>

<style scoped>
.topic { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 12px 24px; align-items: center }
@media (max-width: 640px) { .topic { grid-template-columns: minmax(0, 1fr) } }
</style>
