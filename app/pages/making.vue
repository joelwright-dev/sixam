<script setup lang="ts">
// One decision at a time. Whatever can be done without you runs by itself and only shows as a line in the queue.
const { data, act } = useNiche()
const busy = ref(new Set<number>()) // topics being worked on
const writing = ref(new Set<number>()) // videos having their script written
const editing = ref(false)
const at = ref<string | null>(null)
const chosen = ref<Record<number, number>>({})
const titles = ref<Record<number, string>>({})
const signals = ref({ demand: 5, competition: 5, shelfLife: 5, incomeFit: 5, effort: 5 })
const names = { demand: 'Demand', competition: 'Competition', shelfLife: 'Shelf life', incomeFit: 'Income fit', effort: 'Effort' } as const
const approved = computed(() => data.value!.topics.filter(t => t.status === 'approved').sort((a, b) => (b.score ?? -1) - (a.score ?? -1)))
const videos = computed(() => data.value!.videos.filter(v => v.status === 'making'))

interface Item { key: string, kind: 'upload' | 'check' | 'script' | 'choose' | 'draft', label: string, title: string, topic?: Topic, video?: Video }
/** Everything waiting on you, nearest to finished first. */
const queue = computed<Item[]>(() => {
  const vs = videos.value.filter(v => !writing.value.has(v.id))
  const ts = approved.value.filter(t => !busy.value.has(t.id))
  const video = (kind: Item['kind'], label: string) => (v: Video): Item => ({ key: `v${v.id}`, kind, label, title: v.title || 'Untitled video', video: v })
  const topic = (kind: Item['kind'], label: string) => (t: Topic): Item => ({ key: `t${t.id}`, kind, label, title: t.title, topic: t })
  return [
    ...vs.filter(v => v.script.trim() && !v.blockers.length).map(video('upload', 'Upload')),
    ...vs.filter(v => v.script.trim() && v.blockers.length).map(video('check', 'Check')),
    ...vs.filter(v => !v.script.trim()).map(video('script', 'Needs a script')),
    ...ts.filter(t => t.options.length).map(topic('choose', 'Pick an angle')),
    ...ts.filter(t => !t.options.length).map(topic('draft', 'Needs options')),
  ]
})
const working = computed(() => [
  ...approved.value.filter(t => busy.value.has(t.id)).map(t => `Working on “${t.title}”`),
  ...videos.value.filter(v => writing.value.has(v.id)).map(v => `Writing the script for “${v.title || 'Untitled video'}”`),
])
const item = computed(() => queue.value.find(i => i.key === at.value) ?? queue.value[0])
function next() { const i = queue.value.findIndex(q => q.key === item.value?.key); at.value = queue.value[(i + 1) % queue.value.length]?.key ?? null; editing.value = false }

const option = computed(() => { const t = item.value?.topic; return t?.options.find(o => o.id === chosen.value[t.id]) ?? t?.options[0] })
const title = computed(() => option.value ? titles.value[option.value.id] ?? option.value.titles[0] ?? '' : '')

async function run(id: number, fn: () => Promise<unknown>) { busy.value.add(id); await fn(); busy.value.delete(id) }
const options = (t: Topic) => run(t.id, () => act(() => $fetch(`/api/topics/${t.id}/options`, { method: 'POST' }), `Options ready for “${t.title}”`))
const blank = (t: Topic) => run(t.id, async () => { const v = await act(() => $fetch(`/api/topics/${t.id}/blank`, { method: 'POST' })); if (v) await navigateTo(`/video/${v.id}`) })
/** Starts the video, then has the script written in the background while you move on. */
async function start(t: Topic) {
  const o = option.value
  if (!o) return
  const auto = data.value!.setup.claude
  busy.value.add(t.id)
  const v = await act(() => $fetch(`/api/options/${o.id}/choose`, { method: 'POST', body: { title: title.value } }), auto ? 'Started. The script is being written' : undefined)
  busy.value.delete(t.id)
  if (!v) return
  if (!auto) return navigateTo(`/video/${v.id}`)
  at.value = null
  writing.value.add(v.id)
  await act(() => $fetch(`/api/videos/${v.id}/script`, { method: 'POST' }), 'Script written. It is ready for you to check')
  writing.value.delete(v.id)
}
function edit(t: Topic) { signals.value = { ...(t.signals ?? { demand: 5, competition: 5, shelfLife: 5, incomeFit: 5, effort: 5 }) }; editing.value = !editing.value }
const save = (t: Topic) => run(t.id, async () => { await act(() => $fetch(`/api/topics/${t.id}/signals`, { method: 'PUT', body: signals.value }), 'Score saved'); editing.value = false })
function drop(t: Topic) {
  if (!confirm(`Drop “${t.title}”? It moves to rejected topics.`)) return
  return run(t.id, () => act(() => $fetch(`/api/topics/${t.id}/reject`, { method: 'POST', body: { reason: 'Dropped after approval' } }), 'Dropped'))
}
const tone = (score: number | null) => score === null ? '' : score >= 70 ? 'up' : score >= 50 ? 'gold' : 'down'
</script>

<template>
  <div class="between">
    <div class="pagehead"><Mosaic name="hammer" :size="44" /><h1>Making</h1></div>
    <p class="quiet"><b class="num count">{{ queue.length }}</b> waiting on you<span v-if="working.length"> · {{ working.length }} running by itself</span></p>
  </div>

  <!-- The queue is one line: what else is waiting, and what is running without you -->
  <div v-if="queue.length > 1 || working.length" class="queue">
    <button v-for="q in queue" :key="q.key" class="chip" :class="{ on: q.key === item?.key }" :aria-pressed="q.key === item?.key" @click="at = q.key; editing = false">
      <b>{{ q.label }}</b><span>{{ q.title }}</span>
    </button>
    <span v-for="w in working" :key="w" class="chip idle"><i class="spin" aria-hidden="true" /><span>{{ w }}</span></span>
  </div>

  <article v-if="item" :key="item.key" class="panel stack">
    <template v-if="item.video">
      <div class="tight"><span class="tag gold">{{ item.label }}</span><h3 class="big">{{ item.title }}</h3></div>
      <p v-if="item.kind === 'upload'" class="quiet">Everything is checked. It needs the finished video file.</p>
      <p v-else-if="item.kind === 'script'" class="quiet">There is no script yet. Open it to have one written, or paste your own.</p>
      <ul v-else class="todo"><li v-for="b in item.video.blockers" :key="b">{{ b }}</li></ul>
      <div class="row">
        <button class="main" @click="navigateTo(`/video/${item.video.id}`)">{{ item.kind === 'upload' ? 'Open and upload' : item.kind === 'check' ? 'Open and check' : 'Open it' }}</button>
        <button v-if="queue.length > 1" class="plain" @click="next">Skip for now</button>
      </div>
    </template>

    <template v-else-if="item.topic">
      <div class="lead">
        <div class="halo" :style="{ '--score': item.topic.score ?? 0 }" :title="item.topic.score === null ? 'Not scored yet' : `Priority score ${item.topic.score} out of 100`"><b class="num">{{ item.topic.score ?? '–' }}</b></div>
        <div class="tight">
          <div class="row"><span class="tag gold">{{ item.label }}</span><span class="tag" :class="tone(item.topic.score)">{{ priority(item.topic.score) }} priority</span></div>
          <h3 class="big">{{ item.title }}</h3>
          <p v-if="item.topic.scoreReason" class="quiet">{{ item.topic.scoreReason }}</p>
        </div>
      </div>

      <template v-if="item.topic.options.length">
        <div class="options" role="radiogroup" aria-label="Angles">
          <div v-for="(o, i) in item.topic.options" :key="o.id" class="option" :class="{ on: option?.id === o.id }" @click="chosen[item.topic.id] = o.id">
            <label class="pick"><input type="radio" :name="`option${item.topic.id}`" :checked="option?.id === o.id" @change="chosen[item.topic.id] = o.id"><span class="tag gold">Angle {{ i + 1 }}</span></label>
            <h3>{{ o.angle }}</h3>
            <p>“{{ o.hook }}”</p>
            <fieldset class="tight" :disabled="option?.id !== o.id"><legend class="small quiet">Title</legend>
              <label v-for="x in o.titles" :key="x" class="tick"><input type="radio" :name="`title${o.id}`" :checked="(titles[o.id] ?? o.titles[0]) === x" @change="titles[o.id] = x">{{ x }}</label>
            </fieldset>
            <details><summary>Plan, thumbnails and products</summary>
              <ol><li v-for="b in o.outline" :key="b">{{ b }}</li></ol>
              <p v-for="x in o.thumbnails" :key="x" class="small quiet">Thumbnail: {{ x }}</p>
              <p v-if="o.products.length" class="small quiet">Products: {{ o.products.join(', ') }}</p>
            </details>
          </div>
        </div>
        <div class="go">
          <p class="tight"><span class="small quiet">{{ data!.setup.claude ? 'Approve this and the script is written for you' : 'You are starting' }}</span><b>{{ title }}</b></p>
          <div class="row">
            <button v-if="queue.length > 1" class="plain" @click="next">Skip for now</button>
            <button class="main" @click="start(item.topic)">Approve this angle</button>
          </div>
        </div>
      </template>
      <div v-else class="row">
        <button v-if="data!.setup.claude" class="main" @click="options(item.topic)">Draft options</button>
        <button @click="blank(item.topic)">Write it myself</button>
        <span v-if="!data!.setup.claude" class="small quiet">Add a Claude API key to have options drafted for you.</span>
      </div>

      <!-- Everything that is not the decision itself stays folded away -->
      <details class="more">
        <summary>Score details and other choices</summary>
        <div class="stack">
          <div v-if="item.topic.signals" class="signals">
            <span v-for="(label, key) in names" :key="key" class="small quiet">{{ label }} <Meter small :value="item.topic.signals[key]" :tone="key === 'competition' || key === 'effort' ? 'bad' : 'good'" /></span>
          </div>
          <form v-if="editing" class="grid" @submit.prevent="save(item.topic)">
            <label v-for="(label, key) in names" :key="key" class="field">{{ label }}: {{ signals[key] }}<input v-model.number="signals[key]" type="range" min="0" max="10"></label>
            <div class="row"><button class="main">Save score</button><button type="button" class="plain" @click="editing = false">Cancel</button></div>
          </form>
          <div class="row">
            <button v-if="!editing" @click="edit(item.topic)">Adjust score</button>
            <button v-if="item.topic.options.length && data!.setup.claude" @click="options(item.topic)">Draft new options</button>
            <button v-if="item.topic.options.length" title="Skip the options and start with an empty script" @click="blank(item.topic)">Write it myself</button>
            <button class="plain" @click="drop(item.topic)">Drop this topic</button>
          </div>
        </div>
      </details>
    </template>
  </article>
  <p v-else class="empty">{{ working.length ? 'Nothing needs you right now. The rest is running by itself.' : 'Nothing needs you.' }} <NuxtLink v-if="!working.length" to="/">Approve a topic</NuxtLink></p>
</template>

<style scoped>
.count { color: var(--mark); font-size: 18px; font-weight: 700 }
.queue { display: flex; gap: 8px; overflow-x: auto; padding-bottom: 4px }
.chip { flex: none; display: flex; gap: 8px; align-items: center; max-width: 280px; min-height: 0; padding: 6px 12px; border-radius: 999px; font-weight: 400; font-size: 13px; background: #0e152999; border: 1px solid var(--line); color: var(--quiet) }
.chip b { font: 600 11px var(--mono); text-transform: uppercase; letter-spacing: .06em; color: var(--mark); white-space: nowrap }
.chip span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap }
.chip.on { border-color: var(--mark); color: var(--ink); box-shadow: 0 0 18px #e2b23333 }
.chip.idle { border-style: dashed }
.spin { flex: none; width: 10px; height: 10px; border-radius: 50%; border: 2px solid var(--line); border-top-color: var(--mark); animation: spin 1s linear infinite }
@keyframes spin { to { transform: rotate(1turn) } }

.lead { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 18px; align-items: center }
.big { font-size: 22px; line-height: 1.3 }
/* A nimbus of gold tiles that closes as the score rises */
.halo { width: 76px; aspect-ratio: 1; border-radius: 50%; display: grid; place-items: center; background: radial-gradient(closest-side, #0e1529 76%, transparent 78%), repeating-conic-gradient(#0e1529 0 1.4deg, transparent 0 12deg), conic-gradient(#f8e08e, #e2b233 calc(var(--score) * 1%), #253158 0); box-shadow: 0 0 30px #e2b23340 }
.halo b { font-size: 24px; font-weight: 700; line-height: 1.15; background: var(--gold-text); -webkit-background-clip: text; background-clip: text; color: transparent }
.todo { margin: 0; padding-left: 20px; color: var(--quiet) }

.options { display: grid; gap: 14px; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); align-items: start }
.option { display: grid; gap: 10px; align-content: start; background: #0b1124; border: 1px solid var(--line); border-radius: 12px; padding: 16px; cursor: pointer; transition: border-color .15s, box-shadow .15s, opacity .15s }
.option:not(.on) { opacity: .7 }
.option:hover { opacity: 1; border-color: #e2b23366 }
.option.on { cursor: default; border-color: var(--mark); box-shadow: 0 0 0 1px var(--mark), 0 0 34px #e2b23326 }
.pick { display: flex; gap: 10px; align-items: center; cursor: pointer }
.pick input { margin: 0 }
.go { position: sticky; bottom: 14px; display: flex; flex-wrap: wrap; gap: 12px 20px; justify-content: space-between; align-items: center; padding: 12px 14px 12px 18px; background: #172040f2; backdrop-filter: blur(10px); border: 1px solid #e2b23355; border-radius: 12px; box-shadow: 0 10px 30px #000000aa }
.go .tight { gap: 0; flex: 1; min-width: 220px }
.more { border-top: 1px solid var(--line); padding-top: 12px }
.more > .stack { margin-top: 14px }
.signals { display: flex; flex-wrap: wrap; gap: 4px 16px }
.signals span { white-space: nowrap }
fieldset { border: 0; padding: 0; margin: 0; min-width: 0 } summary { cursor: pointer; color: var(--lapis) } ol { padding-left: 20px; margin: 8px 0 }
@media (prefers-reduced-motion: reduce) { .spin { animation: none } }
</style>
