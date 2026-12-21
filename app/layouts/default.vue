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
// Good news clears itself; problems stay until dismissed
let fade: ReturnType<typeof setTimeout> | undefined
watch(notice, (n) => { clearTimeout(fade); if (n && !n.bad) fade = setTimeout(() => { notice.value = null }, 6000) })

const inbox = computed(() => data.value?.topics.filter(t => t.status === 'inbox').length ?? 0)
const live = computed(() => data.value?.videos.filter(v => v.status === 'uploaded').length ?? 0)
const total = (pick: (v: Video) => number) => data.value?.videos.reduce((n, v) => n + pick(v), 0) ?? 0
const profit = computed(() => total(v => v.money.profit))
const goal = 30 // videos before learned scoring has enough to go on

// Brisbane clock and the time left until 6 am there (20:00 UTC), the hour the daily run is set for
const now = ref(Date.now())
let timer: ReturnType<typeof setInterval> | undefined
onMounted(() => { timer = setInterval(() => { now.value = Date.now() }, 1000) })
onBeforeUnmount(() => clearInterval(timer))
const clock = computed(() => new Intl.DateTimeFormat('en-AU', { timeZone: 'Australia/Brisbane', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(now.value))
const dawn = computed(() => {
  const d = new Date(now.value)
  const run = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 20)
  const ms = (run > now.value ? run : run + 864e5) - now.value
  return `${Math.floor(ms / 36e5)}h ${String(Math.floor(ms % 36e5 / 6e4)).padStart(2, '0')}m`
})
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
    <aside>
      <NuxtLink to="/" class="brand" title="Sixam: the work starts at dawn"><Mosaic name="sun" :size="42" /><span>Sixam</span></NuxtLink>
      <label v-if="list.length" class="niche"><span>Niche</span>
        <span class="picked">{{ list.find(n => n.id === id)?.name }}<i aria-hidden="true">▾</i></span>
        <select :value="id" aria-label="Niche" @change="choose">
          <option v-for="n in list" :key="n.id" :value="n.id">{{ n.name }}</option>
          <option value="new">Add a niche…</option>
        </select>
      </label>
      <nav aria-label="Main">
        <NuxtLink to="/"><Mosaic name="star" :size="30" /><span>Topics</span><b v-if="inbox">{{ inbox }}</b></NuxtLink>
        <NuxtLink to="/making" :class="{ on: route.path.startsWith('/video') }"><Mosaic name="hammer" :size="30" /><span>Making</span><b v-if="making">{{ making }}</b></NuxtLink>
        <NuxtLink to="/results"><Mosaic name="wheat" :size="30" /><span>Results</span></NuxtLink>
        <NuxtLink to="/settings"><Mosaic name="anchor" :size="30" /><span>Settings</span></NuxtLink>
      </nav>
      <NuxtLink v-if="data" to="/results" class="laid" :title="`Each video you publish lays more of the sun. It is whole at ${goal}, when there are enough results to learn from.`">
        <Mosaic name="sun" :size="88" :built="Math.min(1, live / goal)" />
        <p><b class="num">{{ live }}</b><span class="quiet"> of {{ goal }} videos laid</span></p>
      </NuxtLink>
      <button class="plain out" @click="leave">Sign out</button>
    </aside>
    <div class="body">
      <div class="top">
        <div class="ticker">
          <template v-if="data">
            <div class="cell"><span>To approve</span><b :key="inbox" class="tick" :class="{ gold: inbox }">{{ inbox }}</b></div>
            <div class="cell"><span>In making</span><b :key="making" class="tick">{{ making }}</b></div>
            <div class="cell less"><span>Live</span><b :key="live" class="tick">{{ live }}</b></div>
            <div class="cell less"><span>Views</span><b>{{ total(v => v.views).toLocaleString('en-AU') }}</b></div>
            <div class="cell least"><span>Income</span><b>{{ aud(total(v => v.money.income)) }}</b></div>
            <div class="cell least"><span>Costs</span><b>{{ aud(total(v => v.money.costs)) }}</b></div>
            <div class="cell profit" :class="profit < 0 ? 'down' : 'up'"><span>Profit</span><b :key="profit" class="tick" :class="profit < 0 ? 'bad' : 'good'">{{ profit < 0 ? '▼' : '▲' }} {{ aud(profit) }}</b></div>
          </template>
          <div class="cell clock"><span>Brisbane</span><b>{{ clock }}</b></div>
          <div class="cell"><span>6 am in</span><b class="gold">{{ dawn }}</b></div>
        </div>
        <div class="tesserae" />
      </div>
      <main>
        <form v-if="adding" class="panel row" @submit.prevent="add">
          <input v-model="name" aria-label="Niche name" placeholder="Niche name" required style="flex: 1; min-width: 200px">
          <button class="main">Add niche</button><button type="button" class="plain" @click="adding = false">Cancel</button>
        </form>
        <p v-if="failed" class="empty bad">{{ failed }}</p>
        <slot v-else-if="data" />
        <p v-else class="quiet">Loading…</p>
      </main>
      <div v-if="notice" class="notice" :class="{ bad: notice.bad }" role="status"><span>{{ notice.text }}</span><button class="plain" aria-label="Dismiss" @click="notice = null">✕</button></div>
    </div>
  </div>
</template>

<style scoped>
.shell { display: grid; grid-template-columns: 248px minmax(0, 1fr); min-height: 100vh }
aside { position: sticky; top: 0; height: 100vh; display: flex; flex-direction: column; gap: 22px; padding: 20px 14px; background: linear-gradient(180deg, #1a2a5cd9, #0b1228d9 60%, #2a1a2ed9); backdrop-filter: blur(14px); border-right: 1px solid var(--line) }
.brand { display: flex; gap: 12px; align-items: center; text-decoration: none }
.brand :deep(svg) { border-radius: 6px; animation: glow 6s ease-in-out infinite }
@keyframes glow { 0%, 100% { box-shadow: 0 0 18px #e2b23344 } 50% { box-shadow: 0 0 34px #ff9a4a88 } }
.brand span { font: 600 28px/1.3 var(--serif); letter-spacing: .04em; background: var(--gold-text); -webkit-background-clip: text; background-clip: text; color: transparent }
.niche { display: grid; gap: 4px; font-size: 10px; text-transform: uppercase; letter-spacing: .14em; color: var(--quiet) }
/* The full niche name wraps here; the real select sits invisibly on top of it */
.niche { position: relative }
.picked { display: flex; gap: 8px; justify-content: space-between; align-items: center; padding: 9px 12px; border: 1px solid var(--line); border-radius: 10px; background: #0b1228; font-size: 14px; font-weight: 650; line-height: 1.3; text-transform: none; letter-spacing: 0; color: var(--ink) }
.picked i { font-style: normal; color: var(--mark) }
.niche select { position: absolute; inset: 0; width: 100%; height: 100%; min-height: 0; opacity: 0; cursor: pointer }
.niche:hover .picked { border-color: var(--mark) }
.niche:focus-within .picked { outline: 2px solid var(--mark); outline-offset: 2px }
nav { display: grid; gap: 4px }
nav a { position: relative; display: flex; gap: 12px; align-items: center; padding: 9px 10px; border-radius: 12px; transition: background .15s, color .15s, transform .15s; border: 1px solid transparent; color: var(--quiet); text-decoration: none; font-weight: 600; white-space: nowrap }
nav a:hover { color: var(--ink); background: #ffffff0f; transform: translateX(2px) }
nav a.router-link-exact-active, nav a.on { color: var(--ink); background: linear-gradient(90deg, #e2b23338, #ff7a5914 70%, transparent); border-color: #e2b23355; box-shadow: 0 0 24px #e2b2331f }
nav a.router-link-exact-active::before, nav a.on::before { content: ''; position: absolute; left: -1px; top: 8px; bottom: 8px; width: 3px; border-radius: 2px; background: var(--dawn); background-size: 100% 300%; box-shadow: 0 0 12px #ffb04a }
nav b { margin-left: auto; font: 700 12px var(--mono); background: var(--mark); color: var(--mark-ink); border-radius: 3px; padding: 1px 7px; box-shadow: 0 0 12px #e2b23377 }
.laid { margin-top: auto; display: grid; gap: 8px; justify-items: center; padding: 14px; border: 1px solid var(--line); border-radius: 14px; background: #0b122899; color: inherit; text-decoration: none; text-align: center; transition: border-color .2s, box-shadow .2s }
.laid:hover { border-color: #e2b23366; box-shadow: 0 0 30px #e2b23322 }
.laid b { color: var(--mark); font-size: 16px }
.out { align-self: flex-start }
/* A figure flashes gold when it changes, like a price moving */
.tick { animation: tick 1.4s ease-out }
@keyframes tick { from { text-shadow: 0 0 18px #ffd978, 0 0 2px #fff; color: #fff3c4 } }
.top { position: sticky; top: 0; z-index: 5 }
.ticker { display: flex; overflow-x: auto; background: #0b1228ee; backdrop-filter: blur(8px); border-bottom: 1px solid var(--line) }
.cell { display: grid; padding: 9px 18px; border-right: 1px solid var(--line); white-space: nowrap }
.cell span { font-size: 10px; text-transform: uppercase; letter-spacing: .14em; color: var(--quiet) }
.cell b { font: 700 16px/1.3 var(--mono); font-variant-numeric: tabular-nums }
.cell.profit.up { background: linear-gradient(180deg, #3ddc9722, transparent) }
.cell.profit.down { background: linear-gradient(180deg, #ff6b5722, transparent) }
/* Drop the lesser figures before anything is cut off */
@media (max-width: 1380px) { .cell.least { display: none } }
@media (max-width: 1120px) { .cell.less { display: none } }
@media (max-width: 560px) { .cell.clock { display: none } }
.cell b.gold { color: var(--mark) }
.cell.clock { margin-left: auto; border-left: 1px solid var(--line) }
.tesserae { position: relative; overflow: hidden; height: 5px; background: var(--tesserae); border-bottom: 1px solid #241a12 }
/* A slow glint that travels along the tiles */
.tesserae::after { content: ''; position: absolute; inset: 0; width: 30%; background: linear-gradient(90deg, transparent, #ffffffcc, transparent); animation: glint 7s linear infinite }
@keyframes glint { from { transform: translateX(-100%) } to { transform: translateX(440%) } }
@media (prefers-reduced-motion: reduce) { .tesserae::after, .brand :deep(svg), .tick { animation: none } }
main { max-width: 1400px; padding: 28px 28px 80px; display: grid; gap: 22px; grid-template-columns: minmax(0, 1fr) }
.notice { position: fixed; right: 24px; bottom: 24px; z-index: 20; display: flex; gap: 10px; align-items: center; max-width: min(460px, calc(100vw - 48px)); padding: 10px 8px 10px 16px; border: 1px solid var(--line); border-left: 4px solid var(--good); border-radius: 10px; background: #172040f7; box-shadow: 0 14px 40px #000000bb; animation: rise .3s ease both }
.notice button { min-height: 28px }
.notice.bad { border-left-color: var(--bad) }
@media (max-width: 860px) {
  .shell { grid-template-columns: minmax(0, 1fr) }
  aside { position: static; height: auto; flex-direction: row; flex-wrap: wrap; align-items: center; gap: 10px 14px; border-right: 0 }
  .brand span { font-size: 22px }
  .niche { flex: 1; min-width: 140px } .niche > span:first-child { display: none }
  nav { display: flex; order: 3; flex: 1 0 100%; overflow-x: auto }
  .out { margin: 0 }
  .laid { display: none }
  main { padding: 18px 14px 60px }
}
</style>
