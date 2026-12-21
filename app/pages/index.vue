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
const find = () => run('find', () => act(() => $fetch(`/api/niches/${id.value}/find`, { method: 'POST' }), r => `${r.added} new topic${r.added === 1 ? '' : 's'}${r.errors.length ? `. ${r.errors.length} problem${r.errors.length === 1 ? '' : 's'}: ${r.errors[0]}` : ''}`))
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

// Ticking rows lets you reject many at once
const marked = ref(new Set<number>())
const bulkReason = ref('')
const picked = computed(() => items.value.filter(t => marked.value.has(t.id)))
const allMarked = computed(() => items.value.length > 0 && picked.value.length === items.value.length)
function mark(id: number) { const next = new Set(marked.value); if (next.has(id)) next.delete(id); else next.add(id); marked.value = next }
function markAll() { marked.value = allMarked.value ? new Set() : new Set(items.value.map(t => t.id)) }
async function rejectMarked() {
  const ids = picked.value.map(t => t.id)
  if (!ids.length) return
  await run('reject', () => act(async () => {
    for (const topic of ids) await $fetch(`/api/topics/${topic}/reject`, { method: 'POST', body: { reason: bulkReason.value } })
    return ids.length
  }, count => `Rejected ${count} topic${count === 1 ? '' : 's'}`))
  marked.value = new Set(); bulkReason.value = ''
}

// The greeting follows Brisbane time
const brisbane = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-AU', { timeZone: 'Australia/Brisbane', ...options }).format(new Date())
// The sky in the banner follows the hour. Add ?hour=6 (0 to 24) to the address to see another time of day.
const route = useRoute()
const minute = ref(Date.now())
let timer: ReturnType<typeof setInterval> | undefined
onMounted(() => { timer = setInterval(() => { minute.value = Date.now() }, 60_000) })
onBeforeUnmount(() => clearInterval(timer))
const hour = computed(() => {
  const asked = Number(route.query.hour)
  if (route.query.hour && Number.isFinite(asked)) return asked
  const parts = new Intl.DateTimeFormat('en-AU', { timeZone: 'Australia/Brisbane', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(minute.value)
  const part = (type: string) => Number(parts.find(p => p.type === type)?.value ?? 0)
  return part('hour') + part('minute') / 60
})
const greeting = computed(() => hour.value < 5 ? 'Still up' : hour.value < 12 ? 'Good morning' : hour.value < 18 ? 'Good afternoon' : 'Good evening')
function shine(event: PointerEvent) {
  const el = event.currentTarget as HTMLElement
  const box = el.getBoundingClientRect()
  el.style.setProperty('--mx', `${event.clientX - box.left}px`)
  el.style.setProperty('--my', `${event.clientY - box.top}px`)
}
const today = brisbane({ weekday: 'long', day: 'numeric', month: 'long' })
const waiting = computed(() => data.value!.topics.filter(t => t.status === 'inbox').length)
const unfinished = computed(() => data.value!.videos.filter(v => v.status === 'making').length)
// One for each day of the week, Sunday first
const mottos = [['Deo gratias', 'Thanks be to God'], ['Ora et labora', 'Pray and work'], ['Fiat lux', 'Let there be light'], ['Laborare est orare', 'To work is to pray'], ['Sursum corda', 'Lift up your hearts'], ['Ad maiorem Dei gloriam', 'For the greater glory of God'], ['Lumen de lumine', 'Light from light']] as const
const weekday = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].indexOf(brisbane({ weekday: 'long' }))
const motto = mottos[Math.max(0, weekday)]!
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`
/** How far a source video outran its channel: views for each subscriber. */
function signal(t: Topic) {
  const { views, subscribers } = t.evidence
  if (!views || !subscribers) return null
  const ratio = views / subscribers
  return { text: `${ratio >= 10 ? Math.round(ratio) : ratio.toFixed(1)}×`, strong: ratio >= 1 }
}
</script>

<template>
  <section v-if="show === 'inbox'" class="hero" @pointermove="shine">
    <Dawn :hour="hour" />
    <div class="shine" />
    <p class="motto"><span lang="la">{{ motto[0] }}</span>{{ motto[1] }}</p>
    <div class="copy">
      <p class="date">{{ today }}</p>
      <h1>{{ greeting }}, Joel</h1>
      <p class="brief">
        {{ waiting ? `${plural(waiting, 'topic')} waiting for your call.` : 'Nothing is waiting for your call.' }}
        <NuxtLink v-if="unfinished" to="/making">{{ plural(unfinished, 'video') }} to finish.</NuxtLink>
      </p>
      <div class="row">
        <button class="main" :disabled="!!busy" @click="find">{{ busy === 'find' ? 'Looking…' : 'Find topics' }}</button>
        <button :disabled="!!busy || !data!.setup.claude" :title="data!.setup.claude ? '' : 'Needs a Claude API key'" @click="ideas">{{ busy === 'ideas' ? 'Thinking…' : 'Suggest evergreen ideas' }}</button>
      </div>
    </div>
  </section>
  <h1 v-else>Rejected topics</h1>
  <h2 v-if="show === 'inbox'">Topics to approve</h2>
  <form class="cmd" @submit.prevent="add">
    <span class="num" aria-hidden="true">+</span>
    <input v-model="title" aria-label="Your own topic" placeholder="Add your own topic" required minlength="3">
    <button :disabled="!!busy">Add</button>
  </form>

  <div v-if="items.length" class="panel book">
    <div class="line head"><input v-if="show === 'inbox'" type="checkbox" :checked="allMarked" aria-label="Select every topic" title="Select all" @change="markAll"><span v-else /><span>Signal</span><span>Topic</span><span>Decision</span></div>
    <div v-for="t in items" :key="t.id" class="line" :class="{ strong: signal(t)?.strong, marked: marked.has(t.id) }">
      <input v-if="show === 'inbox'" type="checkbox" :checked="marked.has(t.id)" :aria-label="`Select ${t.title}`" @change="mark(t.id)"><span v-else />
      <div class="sig" :title="signal(t) ? 'Views for each subscriber of the channel it came from' : 'No view figures for this one'">
        <b class="num" :class="signal(t)?.strong ? 'good' : 'quiet'">{{ signal(t)?.text ?? '–' }}</b>
        <span class="small quiet">{{ signal(t) ? 'views per sub' : 'no figures' }}</span>
      </div>
      <div class="tight">
        <h3>{{ t.title }}</h3>
        <p v-if="t.summary" class="quiet">{{ t.summary }}</p>
        <p class="small quiet">
          <a v-if="t.url" :href="t.url" target="_blank" rel="noopener noreferrer">{{ t.origin }}</a><span v-else>{{ t.origin }}</span>
          <span v-if="t.evidence.views"> · <span class="num">{{ n(t.evidence.views) }}</span> views in {{ t.evidence.ageDays }} days, from <span class="num">{{ n(t.evidence.subscribers ?? 0) }}</span> subscribers</span>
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
    </div>
  </div>
  <form v-if="show === 'inbox' && picked.length" class="bulk" @submit.prevent="rejectMarked">
    <b>{{ picked.length }} selected</b>
    <input v-model="bulkReason" aria-label="Why reject them" placeholder="Why? (optional, applies to all)">
    <button class="main" :disabled="!!busy">{{ busy === 'reject' ? 'Rejecting…' : `Reject ${picked.length}` }}</button>
    <button type="button" class="plain" @click="marked = new Set()">Clear</button>
  </form>
  <p v-else-if="!items.length" class="empty">{{ show === 'inbox' ? 'Nothing waiting. Find topics, or add your own.' : 'Nothing rejected yet.' }}</p>
  <div><button class="plain" @click="show = show === 'inbox' ? 'rejected' : 'inbox'">{{ show === 'inbox' ? 'Show rejected topics' : 'Back to topics to approve' }}</button></div>
</template>

<style scoped>
.hero { position: relative; overflow: hidden; display: grid; align-items: end; min-height: 300px; animation: rise .7s ease both; border-radius: 18px; border: 1px solid #e2b23355; box-shadow: 0 24px 70px #000000aa, 0 0 70px #ff9a4a24 }
.hero :deep(.dawn) { position: absolute; inset: 0; width: 100%; height: 100% }
/* Light catches the tiles under the pointer */
.shine { position: absolute; inset: 0; z-index: 1; pointer-events: none; opacity: 0; transition: opacity .4s; background: radial-gradient(220px circle at var(--mx, 50%) var(--my, 50%), #fff6d0aa, transparent 70%); mix-blend-mode: overlay }
.hero:hover .shine { opacity: 1 }
.hero::after { content: ''; position: absolute; inset: 0; background: linear-gradient(90deg, #0a0f1ff2 0%, #0a0f1fd9 42%, #0a0f1f59 64%, transparent 84%) }
.copy { position: relative; z-index: 1; display: grid; gap: 10px; padding: 34px 36px; max-width: 680px }
.motto { position: absolute; z-index: 1; top: 22px; left: 36px; display: flex; gap: 12px; align-items: baseline; font-size: 13px; color: #f0e8d6cc }
.motto span { font: italic 600 20px var(--serif); color: #f8e08e; text-shadow: 0 0 18px #e2b23388 }
.date { font: 600 12px var(--mono); text-transform: uppercase; letter-spacing: .18em; color: var(--mark) }
.hero h1 { font-size: clamp(34px, 4.2vw, 52px); line-height: 1.2 }
.brief { font-size: 17px; margin-bottom: 8px }
.brief a { color: var(--mark) }
.hero button:not(.main) { background: #0a0f1fb3; backdrop-filter: blur(6px) }
.cmd { display: flex; gap: 8px; align-items: center; padding: 7px 7px 7px 16px; background: #111830d9; backdrop-filter: blur(12px); border: 1px solid var(--line); border-radius: 14px }
.cmd:focus-within { border-color: var(--gilt); box-shadow: 0 0 20px #e2b23322 }
.cmd > span { color: var(--mark); font-size: 18px; font-weight: 700 }
.cmd input { flex: 1; border: 0; background: none; outline: 0 }
.book { padding: 0; overflow: hidden }
.line { display: grid; grid-template-columns: 20px 110px minmax(0, 1fr) auto; gap: 12px 20px; align-items: center; padding: 12px 16px; border-top: 1px solid var(--line) }
.line:not(.head) { transition: background .15s, box-shadow .15s }
.line:not(.head):hover { background: #ffffff0a; box-shadow: inset 3px 0 0 var(--mark) }
.line > input { margin: 0 }
.line.marked { background: #e2b23314; box-shadow: inset 3px 0 0 var(--mark) }
.bulk { position: sticky; bottom: 14px; z-index: 4; display: flex; flex-wrap: wrap; gap: 10px; align-items: center; padding: 10px 12px 10px 18px; background: #172040f7; border: 1px solid var(--mark); border-radius: 12px; box-shadow: 0 14px 40px #000000bb }
.bulk input { flex: 1; min-width: 180px }
.line.strong { box-shadow: inset 3px 0 0 var(--good); background: linear-gradient(90deg, #3ddc9712, transparent 40%) }
.head { border-top: 0; padding-block: 8px; background: #0c1326; font-size: 10px; text-transform: uppercase; letter-spacing: .12em; color: var(--quiet); font-weight: 600 }
.sig { display: grid; justify-items: start }
.sig b { font-size: 26px; line-height: 1.15 }
.sig b.good { text-shadow: 0 0 18px #3ddc9766 }
@media (max-width: 700px) { .line { grid-template-columns: minmax(0, 1fr) } .head { display: none } .sig { display: flex; gap: 8px; align-items: baseline } }
</style>
