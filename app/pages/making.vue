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
  <div class="pagehead"><Mosaic name="hammer" :size="44" /><h1>Making</h1></div>
  <div class="cols">
    <section class="stack">
      <h2>Approved topics, by priority</h2>
      <article v-for="t in approved" :key="t.id" class="panel stack">
        <div class="lead">
          <div class="gauge" :title="t.score === null ? 'Not scored yet' : `Priority score ${t.score} out of 100`">
            <div class="halo" :style="{ '--score': t.score ?? 0 }"><b class="num">{{ t.score ?? '–' }}</b></div>
            <span class="tag" :class="t.score === null ? '' : t.score >= 70 ? 'up' : t.score >= 50 ? 'gold' : 'down'">{{ priority(t.score) }}</span>
          </div>
          <div class="tight">
            <h3>{{ t.title }}</h3>
            <p v-if="t.scoreReason" class="small quiet">{{ t.scoreReason }}</p>
            <div v-if="t.signals" class="signals">
              <span v-for="(label, key) in names" :key="key" class="small quiet">{{ label }} <Meter small :value="t.signals[key]" :tone="key === 'competition' || key === 'effort' ? 'bad' : 'good'" /></span>
            </div>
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
          <div v-for="(o, i) in t.options" :key="o.id" class="stack option">
            <div class="tight"><span class="tag gold">Option {{ i + 1 }}</span><h3>{{ o.angle }}</h3><p>“{{ o.hook }}”</p></div>
            <fieldset class="tight"><legend class="small quiet">Title</legend>
              <label v-for="(x, j) in o.titles" :key="x" class="tick"><input type="radio" :name="`t${o.id}`" :checked="(titles[o.id] ?? o.titles[0]) === x" :value="j" @change="titles[o.id] = x">{{ x }}</label>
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

    <section class="stack">
      <h2>Videos to finish and check</h2>
      <ul v-if="videos.length" class="list">
        <li v-for="v in videos" :key="v.id">
          <NuxtLink :to="`/video/${v.id}`" class="watch">
            <div class="tight"><h3>{{ v.title || 'Untitled video' }}</h3><p class="small quiet">{{ v.blockers.length ? `${v.blockers.length} thing${v.blockers.length === 1 ? '' : 's'} left before it can go up` : 'Nothing left to check' }}</p></div>
            <span class="tag" :class="v.blockers.length ? 'gold' : 'up'">{{ v.blockers.length ? `${v.blockers.length} left` : 'Ready' }}</span>
          </NuxtLink>
        </li>
      </ul>
      <p v-else class="empty">No videos in progress. Choose an option to start one.</p>
    </section>
  </div>
</template>

<style scoped>
.lead { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 14px 20px; align-items: start }
.lead > .row { grid-column: 2 }
.gauge { display: grid; gap: 10px; justify-items: center }
/* A nimbus of gold tiles that closes as the score rises */
.halo { width: 92px; aspect-ratio: 1; border-radius: 50%; display: grid; place-items: center; background: radial-gradient(closest-side, #0e1529 76%, transparent 78%), repeating-conic-gradient(#0e1529 0 1.4deg, transparent 0 12deg), conic-gradient(#f8e08e, #e2b233 calc(var(--score) * 1%), #253158 0); box-shadow: 0 0 30px #e2b23340 }
.gauge b { font-size: 30px; font-weight: 700; line-height: 1.15; background: var(--gold-text); -webkit-background-clip: text; background-clip: text; color: transparent; filter: drop-shadow(0 0 14px #e2b23355) }
.signals { display: flex; flex-wrap: wrap; gap: 4px 16px; margin-top: 4px }
.signals span { white-space: nowrap }
.options { display: grid; gap: 14px; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)) }
.option { align-content: start; background: #0b1124; border: 1px solid var(--line); border-top: 2px solid var(--mark); border-radius: 12px; padding: 16px; transition: transform .2s, box-shadow .2s }
.option:hover { transform: translateY(-3px); box-shadow: 0 14px 34px #00000077, 0 0 26px #e2b23322 }
.watch { display: flex; gap: 12px; justify-content: space-between; align-items: center; color: inherit; text-decoration: none }
fieldset { border: 0; padding: 0; margin: 0 } summary { cursor: pointer; color: var(--lapis) } ol { padding-left: 20px; margin: 8px 0 }
@media (max-width: 760px) { .lead { grid-template-columns: minmax(0, 1fr) } .lead > .row { grid-column: 1 } .gauge { grid-template-columns: auto auto; align-items: center; justify-content: start; gap: 12px } }
</style>
