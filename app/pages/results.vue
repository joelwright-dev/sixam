<script setup lang="ts">
const { id, data, act } = useNiche()
const busy = ref(false)
const rows = computed(() => data.value!.videos.filter(v => v.status === 'uploaded').sort((a, b) => b.money.profit - a.money.profit))
const all = computed(() => data.value!.videos)
const sum = (pick: (v: Video) => number) => all.value.reduce((n, v) => n + pick(v), 0)
const sources = { ads: 'Ads', affiliate: 'Affiliate', store: 'Store', sponsor: 'Sponsors', other: 'Other' } as Record<string, string>
async function sync() { busy.value = true; await act(() => $fetch(`/api/niches/${id.value}/sync`, { method: 'POST' }), r => `Updated ${r.videos} video${r.videos === 1 ? '' : 's'}${r.videos && !r.revenue ? '. No ad revenue yet: YouTube shares it once the channel is in the Partner Program' : ''}`); busy.value = false }
const time = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
</script>

<template>
  <div class="between"><h1>Results</h1><button :disabled="busy || !data!.niche.youtubeConnected" @click="sync">{{ busy ? 'Updating…' : 'Update from YouTube' }}</button></div>
  <section class="panel stack">
    <div class="between"><h2>Profit, all videos</h2><strong class="total num" :class="sum(v => v.money.profit) < 0 ? 'bad' : 'good'">{{ aud(sum(v => v.money.profit)) }}</strong></div>
    <p v-for="(label, key) in sources" v-show="sum(v => v.money.bySource[key] ?? 0)" :key="key" class="between"><span>{{ label }}</span><span class="num">{{ aud(sum(v => v.money.bySource[key] ?? 0)) }}</span></p>
    <p class="between"><span>Costs, including your time</span><span class="num">−{{ aud(sum(v => v.money.costs)) }}</span></p>
  </section>
  <div v-if="rows.length" class="panel scroll" style="padding: 0">
    <table>
      <thead><tr><th>Video</th><th class="num">Predicted</th><th class="num">Views</th><th class="num">Average watch</th><th class="num">Income</th><th class="num">Costs</th><th class="num">Profit</th></tr></thead>
      <tbody><tr v-for="v in rows" :key="v.id">
        <td><NuxtLink :to="`/video/${v.id}`">{{ v.title }}</NuxtLink><div class="small quiet">{{ v.privacy }}</div></td>
        <td class="num">{{ v.predictedScore ?? 'None' }}</td><td class="num">{{ v.views.toLocaleString('en-AU') }}</td><td class="num">{{ time(v.averageSeconds) }}</td>
        <td class="num">{{ aud(v.money.income) }}</td><td class="num">{{ aud(v.money.costs) }}</td><td class="num" :class="v.money.profit < 0 ? 'bad' : 'good'">{{ aud(v.money.profit) }}</td>
      </tr></tbody>
    </table>
  </div>
  <p v-else class="empty">Uploaded videos appear here, best profit first.</p>
  <p class="small quiet">Predicted is the topic's score when you started the video. Compare it with profit to see which signals deserve more weight in Settings. Learned scoring needs about 30 videos; you have {{ rows.length }}.</p>
</template>

<style scoped>.total { font-size: 24px }</style>
