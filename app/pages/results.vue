<script setup lang="ts">
const { id, data, act } = useNiche()
const busy = ref(false)
const rows = computed(() => data.value!.videos.filter(v => v.status === 'uploaded').sort((a, b) => b.money.profit - a.money.profit))
const all = computed(() => data.value!.videos)
const sum = (pick: (v: Video) => number) => all.value.reduce((n, v) => n + pick(v), 0)
const sources = { ads: 'Ads', affiliate: 'Affiliate', store: 'Store', sponsor: 'Sponsors', other: 'Other' } as Record<string, string>
async function sync() { busy.value = true; await act(() => $fetch(`/api/niches/${id.value}/sync`, { method: 'POST' }), r => `Updated ${r.videos} video${r.videos === 1 ? '' : 's'}${r.videos && !r.revenue ? '. No ad revenue yet: YouTube shares it once the channel is in the Partner Program' : ''}`); busy.value = false }
const top = computed(() => Math.max(1, ...rows.value.map(v => Math.abs(v.money.profit))))
const income = computed(() => sum(v => v.money.income))
const time = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
</script>

<template>
  <div class="between"><div class="pagehead"><Mosaic name="wheat" :size="44" /><h1>Results</h1></div><button :disabled="busy || !data!.niche.youtubeConnected" :title="data!.niche.youtubeConnected ? '' : 'Connect a channel in Settings first'" @click="sync">{{ busy ? 'Updating…' : 'Update from YouTube' }}</button></div>
  <div class="kpis">
    <div class="kpi lead"><span>Profit, all videos</span><b :class="sum(v => v.money.profit) < 0 ? 'bad' : 'good'">{{ sum(v => v.money.profit) < 0 ? '▼' : '▲' }} {{ aud(sum(v => v.money.profit)) }}</b></div>
    <div class="kpi"><span>Income</span><b>{{ aud(income) }}</b></div>
    <div class="kpi"><span>Costs, with your time</span><b>{{ aud(sum(v => v.money.costs)) }}</b></div>
    <div class="kpi"><span>Views</span><b>{{ sum(v => v.views).toLocaleString('en-AU') }}</b></div>
    <div class="kpi"><span>Videos live</span><b>{{ rows.length }}</b></div>
  </div>
  <section v-if="income" class="panel stack">
    <h2>Where the income came from</h2>
    <div v-for="(label, key) in sources" v-show="sum(v => v.money.bySource[key] ?? 0)" :key="key" class="source">
      <span>{{ label }}</span>
      <span class="bar"><i :style="{ width: `${Math.round(sum(v => v.money.bySource[key] ?? 0) / income * 100)}%` }" /></span>
      <span class="num">{{ aud(sum(v => v.money.bySource[key] ?? 0)) }}</span>
    </div>
  </section>
  <div v-if="rows.length" class="panel scroll" style="padding: 0">
    <table>
      <thead><tr><th>Video</th><th class="num">Predicted</th><th class="num">Views</th><th class="num">Average watch</th><th class="num">Income</th><th class="num">Costs</th><th class="num">Profit</th><th /></tr></thead>
      <tbody><tr v-for="v in rows" :key="v.id">
        <td><NuxtLink :to="`/video/${v.id}`">{{ v.title }}</NuxtLink><div class="small quiet">{{ v.privacy }}</div></td>
        <td class="num">{{ v.predictedScore ?? 'None' }}</td><td class="num">{{ v.views.toLocaleString('en-AU') }}</td><td class="num">{{ time(v.averageSeconds) }}</td>
        <td class="num">{{ aud(v.money.income) }}</td><td class="num">{{ aud(v.money.costs) }}</td><td class="num" :class="v.money.profit < 0 ? 'bad' : 'good'">{{ aud(v.money.profit) }}</td>
        <td class="barcell"><span class="bar" :class="{ loss: v.money.profit < 0 }"><i :style="{ width: `${Math.round(Math.abs(v.money.profit) / top * 100)}%` }" /></span></td>
      </tr></tbody>
    </table>
  </div>
  <p v-else class="empty">Uploaded videos appear here, best profit first.</p>
  <p class="small quiet">Predicted is the topic's score when you started the video. Compare it with profit to see which signals deserve more weight in Settings. Learned scoring needs about 30 videos; you have {{ rows.length }}.</p>
</template>

<style scoped>
.source { display: grid; grid-template-columns: 110px minmax(0, 1fr) 120px; gap: 14px; align-items: center }
.source .num { text-align: right }
.bar { display: block; height: 8px; border-radius: 2px; background: #253158; overflow: hidden }
.bar i { display: block; height: 100%; background: linear-gradient(90deg, #b17d18, #e2b233); box-shadow: 0 0 10px #e2b23377 }
table .bar i { background: var(--good); box-shadow: none }
table .bar.loss i { background: var(--bad) }
.barcell { width: 140px; vertical-align: middle }
</style>
