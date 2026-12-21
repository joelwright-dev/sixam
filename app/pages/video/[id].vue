<script setup lang="ts">
const { data, act, notice } = useNiche()
const route = useRoute()
const video = computed(() => data.value!.videos.find(v => v.id === Number(route.params.id)))
const draft = reactive({ title: '', description: '', script: '' })
const saved = reactive({ title: '', description: '', script: '' })
const busy = ref('')
const file = ref<File | null>(null)
const preview = ref('')
const when = ref('')
const progress = ref(0)
const manualId = ref('')
const claim = ref('')
const link = reactive({ kind: 'ebay' as 'ebay' | 'amazon' | 'store' | 'other', label: '', url: '' })
const money = reactive({ what: 'income:affiliate', amount: '', note: '' })
// The four stages, and which one needs you now
const steps = computed(() => {
  const v = video.value!
  const up = v.status === 'uploaded'
  const written = !!v.script.trim() && !!v.title.trim()
  const list = [
    { id: 'script', name: 'Script', done: up || written, note: written ? 'Written' : 'Not written' },
    { id: 'check', name: 'Check', done: up || (written && !v.blockers.length), note: up || !v.blockers.length ? 'All checked' : `${v.blockers.length} left` },
    { id: 'upload', name: 'Upload', done: up, note: up ? 'On YouTube' : 'Not uploaded' },
    { id: 'money', name: 'Money', done: false, note: aud(v.money.profit) },
  ]
  const now = list.find(s => !s.done)?.id
  return list.filter(s => !up || s.id === 'script' || s.id === 'money').map(s => ({ ...s, now: s.id === now }))
})
// Only one stage is on screen: the one you chose, or the one that needs you
const tab = ref('')
const shown = computed(() => steps.value.find(s => s.id === tab.value)?.id ?? steps.value.find(s => s.now)?.id ?? 'money')
watch(() => route.params.id, () => { tab.value = '' })
function shortcut(event: KeyboardEvent) {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') { event.preventDefault(); if (dirty.value && !busy.value && video.value?.status === 'making') save() }
}
onMounted(() => window.addEventListener('keydown', shortcut))
onBeforeUnmount(() => window.removeEventListener('keydown', shortcut))
const dirty = computed(() => (['title', 'description', 'script'] as const).some(k => draft[k] !== saved[k]))

// Take in fresh server text only where there are no unsaved edits.
watch(video, (v) => {
  if (!v) return
  for (const key of ['title', 'description', 'script'] as const) { if (draft[key] === saved[key]) draft[key] = v[key]; saved[key] = v[key] }
}, { immediate: true })

const url = (path = '') => `/api/videos/${video.value!.id}${path}`
const patch = (body: Record<string, unknown>) => act(() => $fetch(url(), { method: 'PATCH', body }))
const save = async () => { busy.value = 'save'; await act(() => $fetch(url(), { method: 'PATCH', body: { ...draft } }), 'Saved'); busy.value = '' }
async function write() {
  if (video.value!.script && !confirm('Replace the current script and its claims?')) return
  busy.value = 'write'
  const ok = await act(() => $fetch(url('/script'), { method: 'POST' }), 'Script ready. Check its claims below')
  if (ok) Object.assign(draft, { title: video.value!.title, description: video.value!.description, script: video.value!.script })
  busy.value = ''
}
const setClaims = (claims: Video['claims']) => patch({ claims })
function addClaim() { const text = claim.value.trim(); if (text) { setClaims([...video.value!.claims, { text, checked: false, source: '' }]); claim.value = '' } }
const setCheck = (key: 'mechanics' | 'original' | 'watched', value: boolean) => patch({ checks: { ...video.value!.checks, [key]: value } })
async function addLink() { if (await act(() => $fetch(url('/links'), { method: 'POST', body: link }))) Object.assign(link, { label: '', url: '' }) }
async function addMoney() {
  const [kind, source] = money.what.split(':')
  if (await act(() => $fetch(url('/ledger'), { method: 'POST', body: { kind, source, cents: Math.round(Number(money.amount) * 100), note: money.note } }))) Object.assign(money, { amount: '', note: '' })
}
const remove = (path: string) => act(() => $fetch(path, { method: 'DELETE' as const }))

function pickFile(event: Event) {
  URL.revokeObjectURL(preview.value)
  file.value = (event.target as HTMLInputElement).files?.[0] ?? null
  preview.value = file.value ? URL.createObjectURL(file.value) : ''
  if (video.value!.checks.watched) setCheck('watched', false) // a new cut needs watching again
}
onBeforeUnmount(() => URL.revokeObjectURL(preview.value))

const send = (to: string, f: File) => new Promise<string>((resolve, reject) => {
  const x = new XMLHttpRequest()
  x.open('PUT', to)
  x.setRequestHeader('Content-Type', f.type)
  x.upload.onprogress = (e) => { if (e.lengthComputable) progress.value = Math.round(e.loaded / e.total * 100) }
  x.onload = () => { try { const id = JSON.parse(x.responseText).id; if (x.status < 300 && id) resolve(id); else reject(new Error(`YouTube answered ${x.status}`)) } catch { reject(new Error(`YouTube answered ${x.status}`)) } }
  x.onerror = () => reject(new Error('The upload lost its connection. Check YouTube Studio before trying again, in case it finished. If it did, paste its video ID below'))
  x.send(f)
})
async function upload() {
  const f = file.value!
  busy.value = 'upload'; progress.value = 0
  await act(async () => {
    const { url: to } = await $fetch<{ url: string }>(url('/upload'), { method: 'POST', body: { size: f.size, type: f.type, ...(when.value ? { publishAt: new Date(when.value).toISOString() } : {}) } })
    const youtubeId = await send(to, f)
    manualId.value = youtubeId
    await $fetch(url('/uploaded'), { method: 'POST', body: { youtubeId } })
  }, 'Uploaded to YouTube as private')
  busy.value = ''
}
const record = () => act(() => $fetch(url('/uploaded'), { method: 'POST', body: { youtubeId: manualId.value.trim() } }), 'Recorded')
onBeforeRouteLeave(() => (!dirty.value && busy.value !== 'upload') || confirm('Leave without saving or finishing the upload?'))
watch(() => route.params.id, () => { notice.value = null })
</script>

<template>
  <p v-if="!video" class="empty">That video is not in this niche. <NuxtLink to="/making">Back to Making</NuxtLink></p>
  <template v-else>
    <div class="between">
      <div class="tight"><NuxtLink to="/making" class="small quiet">Back to Making</NuxtLink><h1>{{ video.title || 'Untitled video' }}</h1></div>
      <a v-if="video.youtubeId" :href="`https://studio.youtube.com/video/${video.youtubeId}/edit`" target="_blank" rel="noopener noreferrer">Open in YouTube Studio</a>
    </div>
    <nav class="steps" aria-label="Stages">
      <button v-for="(s, i) in steps" :key="s.id" :class="{ done: s.done, now: s.now, on: s.id === shown }" :aria-pressed="s.id === shown" @click="tab = s.id">
        <span class="dot num">{{ s.done ? '✓' : i + 1 }}</span><span class="tight"><b>{{ s.name }}</b><span class="small">{{ s.note }}</span></span>
      </button>
    </nav>
    <section v-if="video.status === 'making' && video.blockers.length && shown === 'upload'" class="left">
      <b>{{ video.blockers.length }} thing{{ video.blockers.length === 1 ? '' : 's' }} left before it can go up</b>
      <ul><li v-for="b in video.blockers" :key="b">{{ b }}</li></ul>
    </section>
    <p v-if="video.similar" class="notice bad">{{ video.similar }}% of this script's phrases also appear in another of your videos. Repetitive scripts can cost the channel its ads.</p>

    <div class="stack one">
    <div class="stack">
    <section v-show="shown === 'script'" id="script" class="panel stack">
      <div class="between"><h2 class="titled"><Mosaic name="book" :size="28" />Script</h2><button v-if="video.optionId && video.status === 'making'" :disabled="!!busy || !data!.setup.claude" @click="write">{{ busy === 'write' ? 'Writing, about a minute…' : video.script ? 'Write again' : 'Write the script' }}</button></div>
      <label class="field">Title <input v-model="draft.title" :disabled="video.status !== 'making'" maxlength="100"></label>
      <label class="field">Narration <textarea v-model="draft.script" :disabled="video.status !== 'making'" rows="14" /></label>
      <label class="field">Description <textarea v-model="draft.description" :disabled="video.status !== 'making'" rows="3" /></label>
      <div v-if="video.status === 'making'"><button class="main" :disabled="!dirty || !!busy" @click="save">Save text</button></div>
    </section>

    <section v-show="shown === 'script'" class="panel stack">
      <div class="tight"><h2>Product links</h2><p class="quiet small">Tracking and the affiliate disclosure are added for you.</p></div>
      <p v-for="l in video.links" :key="l.id" class="between"><span style="overflow-wrap: anywhere">{{ l.label }} <span class="small quiet">{{ l.url }}</span></span><button v-if="video.status === 'making'" class="plain" @click="remove(`/api/links/${l.id}`)">Remove</button></p>
      <form v-if="video.status === 'making'" class="grid" @submit.prevent="addLink">
        <select v-model="link.kind" aria-label="Link type"><option value="ebay">eBay</option><option value="amazon">Amazon</option><option value="store">Your store</option><option value="other">Other affiliate</option></select>
        <input v-model="link.label" aria-label="Label" placeholder="Label" required><input v-model="link.url" aria-label="Address" type="url" placeholder="https://" required><button>Add link</button>
      </form>
      <details v-if="video.published"><summary>Description as it will be published</summary><pre class="quiet">{{ video.published }}</pre></details>
    </section>

    </div>
    <div class="stack">
    <section v-if="video.status === 'making'" v-show="shown === 'check'" id="check" class="panel stack">
      <h2 class="titled"><Mosaic name="key" :size="28" />Check it</h2>
      <div class="tight">
        <h3>Facts</h3>
        <div v-for="(c, i) in video.claims" :key="i" class="claim">
          <label class="tick"><input type="checkbox" :checked="c.checked" @change="setClaims(video.claims.map((x, j) => j === i ? { ...x, checked: !x.checked } : x))">{{ c.text }}</label>
          <input :value="c.source" :aria-label="`Source for claim ${i + 1}`" placeholder="Where you checked it" @change="setClaims(video.claims.map((x, j) => j === i ? { ...x, source: ($event.target as HTMLInputElement).value } : x))">
        </div>
        <form class="row" @submit.prevent="addClaim"><input v-model="claim" aria-label="Another claim" placeholder="Add a claim to check" style="flex: 1; min-width: 180px"><button>Add claim</button></form>
      </div>
      <div class="tight">
        <h3>Final cut</h3>
        <label class="tick"><input type="checkbox" :checked="video.checks.mechanics" @change="setCheck('mechanics', !video.checks.mechanics)">The mechanics shown are right</label>
        <label class="tick"><input type="checkbox" :checked="video.checks.original" @change="setCheck('original', !video.checks.original)">The visuals and music are mine or licensed</label>
        <label class="tick"><input type="checkbox" :checked="video.checks.watched" @change="setCheck('watched', !video.checks.watched)">I watched the final cut all the way through</label>
      </div>
      <fieldset class="tight">
        <legend><h3>Does it contain realistic AI visuals or voices of real people, places or events?</h3></legend>
        <label class="tick"><input type="radio" name="ai" :checked="video.realisticAi === true" @change="patch({ realisticAi: true })">Yes, label it on YouTube</label>
        <label class="tick"><input type="radio" name="ai" :checked="video.realisticAi === false" @change="patch({ realisticAi: false })">No</label>
      </fieldset>
    </section>

    <section v-if="video.status === 'making'" v-show="shown === 'upload'" id="upload" class="panel stack">
      <h2 class="titled"><Mosaic name="sun" :size="28" />Upload</h2>
      <input type="file" accept="video/*" aria-label="Finished video file" @change="pickFile">
      <video v-if="preview" :src="preview" controls />
      <label class="field" style="max-width: 280px">Make public at (optional) <input v-model="when" type="datetime-local"></label>
      <div class="row">
        <button class="main" :disabled="!!busy || dirty || !file || !!video.blockers.length || !data!.niche.youtubeConnected" @click="upload">{{ busy === 'upload' ? `Uploading ${progress}%` : 'Upload to YouTube' }}</button>
        <span class="small quiet">{{ !data!.niche.youtubeConnected ? 'Connect a channel in Settings first.' : dirty ? 'Save your text first.' : 'It goes up as private.' }}</span>
      </div>
      <details><summary>Already uploaded it another way?</summary><form class="row" style="margin-top: 10px" @submit.prevent="record"><input v-model="manualId" aria-label="YouTube video ID" placeholder="YouTube video ID" required style="width: 200px"><button>Record it</button></form></details>
    </section>

    <section v-show="shown === 'money'" id="money" class="panel stack">
      <div class="between"><h2 class="titled"><Mosaic name="wheat" :size="28" />Money</h2><b class="num" :class="video.money.profit < 0 ? 'bad' : 'good'">{{ aud(video.money.profit) }}</b></div>
      <label class="field" style="max-width: 220px">Your time on it, in minutes <input type="number" min="0" :value="video.reviewMinutes" @change="patch({ reviewMinutes: Math.max(0, Math.round(Number(($event.target as HTMLInputElement).value))) })"></label>
      <p v-if="video.money.review" class="between"><span>Your time</span><span class="num">−{{ aud(video.money.review) }}</span></p>
      <p v-for="l in video.ledger" :key="l.id" class="between"><span>{{ l.source[0]!.toUpperCase() + l.source.slice(1) }} <span class="small quiet">{{ l.note }}</span></span><span class="num">{{ l.kind === 'cost' ? '−' : '' }}{{ aud(l.cents) }} <button v-if="!l.syncKey" class="plain" @click="remove(`/api/ledger/${l.id}`)">Remove</button></span></p>
      <form class="grid" @submit.prevent="addMoney">
        <select v-model="money.what" aria-label="Type">
          <optgroup label="Income"><option value="income:affiliate">Affiliate</option><option value="income:store">Store sales</option><option value="income:sponsor">Sponsor</option><option value="income:other">Other income</option></optgroup>
          <optgroup label="Cost"><option value="cost:production">Production</option><option value="cost:ai">AI tools</option><option value="cost:store">Printing, shipping, refunds</option><option value="cost:other">Other cost</option></optgroup>
        </select>
        <input v-model="money.amount" aria-label="Amount in AUD" type="number" min="0.01" step="0.01" placeholder="AUD" required><input v-model="money.note" aria-label="Note" placeholder="Note"><button>Add</button>
      </form>
    </section>
    </div>
    </div>
    <div v-if="dirty && video.status === 'making'" class="savebar"><span>You have unsaved changes</span><button class="main" :disabled="!!busy" @click="save">{{ busy === 'save' ? 'Saving…' : 'Save text' }}</button><span class="small quiet">Ctrl+S</span></div>
  </template>
</template>

<style scoped>
/* One stage at a time, in a single column */
.one { max-width: 940px }
.steps { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; max-width: 940px }
.steps .on { background: var(--raised); border-color: var(--mark); box-shadow: 0 0 0 1px var(--mark) }
.steps .now:not(.on) { border-color: #e2b23366 }
.steps button { display: flex; gap: 12px; align-items: center; min-height: 0; padding: 10px 14px; text-align: left; white-space: normal; border-radius: 12px; background: #0e152999; color: var(--quiet) }
.steps .tight { gap: 0 } .steps b { color: var(--ink) }
.dot { flex: none; width: 28px; height: 28px; display: grid; place-items: center; border-radius: 4px; background: #253158; font-weight: 700; color: var(--ink) }
.steps .done .dot { background: var(--good); color: #06251a }
.steps .now .dot { background: var(--mark); color: var(--mark-ink) }
.left { padding: 14px 18px; border: 1px solid #e2b23355; border-left: 4px solid var(--mark); border-radius: 12px; background: #e2b2330f }
.left ul { margin: 6px 0 0; padding-left: 20px; columns: 2 280px; color: var(--quiet) }
.savebar { position: fixed; left: 50%; bottom: 24px; transform: translateX(-50%); z-index: 15; display: flex; gap: 14px; align-items: center; padding: 10px 14px 10px 18px; background: #172040f7; border: 1px solid var(--mark); border-radius: 12px; box-shadow: 0 14px 40px #000000bb, 0 0 30px #e2b23333 }
.claim { display: grid; gap: 6px; padding: 8px 0; border-bottom: 1px solid var(--line) }
video { width: 100%; max-height: 460px; background: #000; border-radius: 6px }
fieldset { border: 0; padding: 0; margin: 0 } legend { padding: 0 } summary { cursor: pointer }
.notice { padding: 10px 14px; border: 1px solid var(--line); border-radius: 4px; background: var(--panel) }
summary { color: var(--lapis) }
</style>
