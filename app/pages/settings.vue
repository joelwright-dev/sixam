<script setup lang="ts">
const { id, list, data, act, notice } = useNiche()
const route = useRoute()
const form = reactive({ name: '', brief: '', hourly: 0, storeUrl: '', amazonTag: '', ebayCampaignId: '', weights: { demand: 0, competition: 0, shelfLife: 0, incomeFit: 0, effort: 0 } })
const source = reactive({ kind: 'youtube' as 'youtube' | 'feed', value: '' })
const names = { demand: 'Demand', competition: 'Low competition', shelfLife: 'Shelf life', incomeFit: 'Income fit', effort: 'Low effort' } as const
function load() {
  const n = data.value!.niche
  Object.assign(form, { name: n.name, brief: n.brief, hourly: n.hourlyRateCents / 100, storeUrl: n.storeUrl, amazonTag: n.amazonTag, ebayCampaignId: n.ebayCampaignId, weights: { ...n.weights } })
}
watch(() => data.value?.niche.id, (v) => { if (v) load() }, { immediate: true })
onMounted(() => { if (typeof route.query.message === 'string') { notice.value = { text: route.query.message, bad: false }; history.replaceState(history.state, '', '/settings') } })
async function save() {
  const { hourly, ...rest } = form
  if (await act(() => $fetch(`/api/niches/${id.value}`, { method: 'PATCH', body: { ...rest, hourlyRateCents: Math.round(hourly * 100) } }), 'Saved')) list.value = await $fetch('/api/niches')
}
async function add() { if (await act(() => $fetch(`/api/niches/${id.value}/sources`, { method: 'POST', body: source }))) source.value = '' }
</script>

<template>
  <div class="pagehead"><Mosaic name="anchor" :size="44" /><h1>{{ data!.niche.name }}</h1></div>
  <div class="cols">
  <form class="panel stack" @submit.prevent="save">
    <h2>Workspace</h2>
    <label class="field">Name <input v-model="form.name" required maxlength="80"></label>
    <label class="field">Channel brief, used for every score, option and script <textarea v-model="form.brief" rows="5" maxlength="4000" /></label>
    <div class="grid">
      <label class="field">Store address <input v-model="form.storeUrl" type="url" placeholder="https://"></label>
      <label class="field">Amazon tracking ID <input v-model="form.amazonTag"></label>
      <label class="field">eBay campaign ID <input v-model="form.ebayCampaignId" inputmode="numeric"></label>
      <label class="field">Your time, AUD an hour <input v-model.number="form.hourly" type="number" min="0" step="1" required></label>
    </div>
    <h3>What counts most in a topic's score</h3>
    <div class="grid"><label v-for="(label, key) in names" :key="key" class="field">{{ label }}: {{ form.weights[key] }}<input v-model.number="form.weights[key]" type="range" min="0" max="100" step="5"></label></div>
    <div><button class="main">Save</button></div>
  </form>
  <div class="stack">
  <section class="panel stack">
    <h2>YouTube channel</h2>
    <div class="between">
      <p>{{ data!.niche.youtubeConnected ? data!.niche.youtubeChannelTitle : 'No channel connected' }}</p>
      <a v-if="data!.setup.google" :href="`/api/youtube/connect?niche=${id}`">{{ data!.niche.youtubeConnected ? 'Change channel' : 'Connect a channel' }}</a>
      <span v-else class="small quiet">Add the Google client ID and secret in Vercel first</span>
    </div>
  </section>

  <section class="panel stack">
    <div class="tight"><h2>Where topics come from</h2><p class="small quiet">Checked daily. YouTube searches look for recent videos that beat their channel's size.</p></div>
    <p v-if="!data!.setup.youtubeKey" class="small quiet">YouTube searches need NUXT_YOUTUBE_API_KEY.</p>
    <p v-for="s in data!.sources" :key="s.id" class="between"><span style="overflow-wrap: anywhere">{{ s.kind === 'feed' ? 'Feed' : 'YouTube' }}: {{ s.value }} <span v-if="s.lastError" class="small bad">{{ s.lastError }}</span></span><button class="plain" @click="act(() => $fetch(`/api/sources/${s.id}`, { method: 'DELETE' as const }))">Remove</button></p>
    <form class="row" @submit.prevent="add">
      <select v-model="source.kind" aria-label="Source type" style="width: auto"><option value="youtube">YouTube search</option><option value="feed">News feed (RSS)</option></select>
      <input v-model="source.value" aria-label="Source" :placeholder="source.kind === 'feed' ? 'https://' : 'Search words'" required style="flex: 1; min-width: 180px"><button>Add source</button>
    </form>
  </section>
  </div>
  </div>
</template>
