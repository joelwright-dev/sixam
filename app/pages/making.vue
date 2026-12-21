<script setup lang="ts">
const { data, act } = useNiche()
const busy = ref(new Set<number>())
const editing = ref<number | null>(null)
const titles = ref<Record<number, string>>({})
const signals = ref({ demand: 5, competition: 5, shelfLife: 5, incomeFit: 5, effort: 5 })
const names = { demand: 'Demand', competition: 'Competition', shelfLife: 'Shelf life', incomeFit: 'Income fit', effort: 'Effort' } as const
const approved = computed(() => data.value!.topics.filter(t => t.status === 'approved').sort((a, b) => (b.score ?? -1) - (a.score ?? -1)))
const videos = computed(() => data.value!.videos.filter(v => v.status === 'making'))

async function run(id: number, fn: () => Promise<unknown>) { busy.value.add(id); await fn(); busy.value.delete(id) }
const options = (t: Topic) => run(t.id, () => act(() => $fetch(`/api/topics/${t.id}/options`, { method: 'POST' })))
const blank = (t: Topic) => run(t.id, async () => { const v = await act(() => $fetch(`/api/topics/${t.id}/blank`, { method: 'POST' })); if (v) await navigateTo(`/video/${v.id}`) })
function choose(t: Topic, o: Topic['options'][number]) {
  return run(t.id, async () => {
    const v = await act(() => $fetch(`/api/options/${o.id}/choose`, { method: 'POST', body: { title: titles.value[o.id] ?? o.titles[0] } }))
    if (v) await navigateTo(`/video/${v.id}`)
  })
}
function edit(t: Topic) { signals.value = { ...(t.signals ?? { demand: 5, competition: 5, shelfLife: 5, incomeFit: 5, effort: 5 }) }; editing.value = editing.value === t.id ? null : t.id }
const save = (t: Topic) => run(t.id, async () => { await act(() => $fetch(`/api/topics/${t.id}/signals`, { method: 'PUT', body: signals.value })); editing.value = null })
const drop = (t: Topic) => run(t.id, () => act(() => $fetch(`/api/topics/${t.id}/reject`, { method: 'POST', body: { reason: 'Dropped after approval' } })))
</script>

<template>
  <h1>Making</h1>
  <section class="stack">
    <h2>Videos to finish and check</h2>
    <ul v-if="videos.length" class="list">
      <li v-for="v in videos" :key="v.id" class="between">
        <div class="tight"><h3>{{ v.title }}</h3><p class="small quiet">{{ v.blockers.length ? `${v.blockers.length} thing${v.blockers.length === 1 ? '' : 's'} left before it can go up` : 'Ready to upload' }}</p></div>
        <NuxtLink :to="`/video/${v.id}`">Open</NuxtLink>
      </li>
    </ul>
    <p v-else class="empty">No videos in progress. Choose an option below to start one.</p>
  </section>

  <section class="stack">
    <h2>Approved topics, by priority</h2>
    <article v-for="t in approved" :key="t.id" class="panel stack">
      <div class="between">
        <div class="tight" style="flex: 1; min-width: 240px">
          <h3>{{ t.title }}</h3>
          <p class="small quiet"><b class="num">{{ priority(t.score) }}{{ t.score === null ? '' : `, ${t.score}/100` }}</b><span v-if="t.scoreReason"> · {{ t.scoreReason }}</span></p>
        </div>
        <div class="row">
          <button @click="edit(t)">Adjust score</button>
          <button :disabled="busy.has(t.id)" @click="blank(t)">Write it myself</button>
          <button class="plain" :disabled="busy.has(t.id)" @click="drop(t)">Drop</button>
        </div>
      </div>
      <form v-if="editing === t.id" class="grid" @submit.prevent="save(t)">
        <label v-for="(label, key) in names" :key="key" class="field">{{ label }}: {{ signals[key] }}<input v-model.number="signals[key]" type="range" min="0" max="10"></label>
        <button class="main">Save score</button>
      </form>
      <div v-if="t.options.length" class="options">
        <div v-for="o in t.options" :key="o.id" class="stack option">
          <div class="tight"><h3>{{ o.angle }}</h3><p>“{{ o.hook }}”</p></div>
          <fieldset class="tight"><legend class="small quiet">Title</legend>
            <label v-for="(x, i) in o.titles" :key="x" class="tick"><input type="radio" :name="`t${o.id}`" :checked="(titles[o.id] ?? o.titles[0]) === x" :value="i" @change="titles[o.id] = x">{{ x }}</label>
          </fieldset>
          <details><summary>Plan, thumbnails and products</summary>
            <ol><li v-for="b in o.outline" :key="b">{{ b }}</li></ol>
            <p v-for="x in o.thumbnails" :key="x" class="small quiet">Thumbnail: {{ x }}</p>
            <p v-if="o.products.length" class="small quiet">Products: {{ o.products.join(', ') }}</p>
          </details>
          <button class="main" :disabled="busy.has(t.id)" @click="choose(t, o)">Choose this one</button>
        </div>
      </div>
      <div v-else-if="data!.setup.claude"><button :disabled="busy.has(t.id)" @click="options(t)">{{ busy.has(t.id) ? 'Making options…' : 'Make options' }}</button></div>
      <p v-else class="small quiet">Add a Claude API key to score topics and make options automatically.</p>
    </article>
    <p v-if="!approved.length" class="empty">Approve a topic and it will appear here.</p>
  </section>
</template>

<style scoped>
.options { display: grid; gap: 24px; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)) }
.option { align-content: start; border-top: 2px solid var(--line); padding-top: 14px }
fieldset { border: 0; padding: 0; margin: 0 } summary { cursor: pointer } ol { padding-left: 20px; margin: 8px 0 }
</style>
