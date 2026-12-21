<script setup lang="ts">
// Small mosaic panels: each character is one tessera on a lapis ground.
// g gold, G dark gold, w ivory, r vermilion, . ground
type Name = 'sun' | 'star' | 'hammer' | 'key' | 'wheat' | 'anchor' | 'book'
// `built` is how much of the picture has been laid, 0 to 1; the rest is bare bed
const props = withDefaults(defineProps<{ name: Name, size?: number, built?: number }>(), { size: 24, built: 1 })

const art: Record<Name, string[]> = {
  // Dawn: the 6 am sun coming up over the horizon
  sun: ['...........', '.....g.....', '.g...g...g.', '..g.....g..', '....ggg....', '...gwwwg...', 'g.gwwwwwg.g', '..gwwwwwg..', 'rrrrrrrrrrr', 'GGGGGGGGGGG', 'rrrrrrrrrrr'],
  // The star to follow: topics worth chasing
  star: ['.....g.....', '.....g.....', '..g..G..g..', '...gGgGg...', '....gwg....', 'ggGgwwwgGgg', '....gwg....', '...gGgGg...', '..g..G..g..', '.....g.....', '.....g.....'],
  // The workman's hammer: making
  hammer: ['...........', '..gggggg...', '..ggggggggg', '..gggggg...', '....ww.....', '....ww.....', '....ww.....', '....ww.....', '....ww.....', '....ww.....', '...........'],
  // The key: nothing goes out until it is checked
  key: ['....ggg....', '...g...g...', '...g...g...', '....ggg....', '.....g.....', '.....g.....', '.....g.....', '.....ggg...', '.....g.....', '.....ggg...', '...........'],
  // Wheat: the harvest, results and money
  wheat: ['.....g.....', '....ggg....', '...g.g.g...', '...ggggg...', '..g..g..g..', '..gg.g.gg..', '...g.g.g...', '.....g.....', '.....G.....', '.....G.....', '.....G.....'],
  // The anchor: what holds steady, settings
  anchor: ['.....g.....', '....g.g....', '.....g.....', '..ggggggg..', '.....g.....', '.....g.....', 'g....g....g', 'g....g....g', '.g...g...g.', '..ggggggg..', '.....g.....'],
  // The book: the script
  book: ['...........', '...........', '.ww.....ww.', 'wwwww.wwwww', 'wgggwrwgggw', 'wwwwwrwwwww', 'wgggwrwgggw', 'wwwwwrwwwww', 'wwwwwrwwwww', '.....r.....', '...........'],
}
const colours: Record<string, string[]> = {
  '.': ['#1f3a6e', '#24427c', '#1a3263', '#274682'],
  'g': ['#d9a520', '#e2b233', '#cf9a17'],
  'G': ['#a87412', '#b17d18'],
  'w': ['#f3ead7', '#e9dfc8', '#f8f1e2'],
  'r': ['#b23a26', '#a3301c', '#bd4630'],
}
const tiles = computed(() => art[props.name].flatMap((row, y) => [...row].map((c, x) => {
  const shades = colours[c] ?? colours['.']!
  const laid = (x * 37 + y * 101 + x * y * 17) % 121 < props.built * 121
  return { k: `${x}-${y}`, x: x + 0.08, y: y + 0.08, fill: laid ? shades[(x * 7 + y * 13 + x * y) % shades.length]! : '#2e231a' }
})))
</script>

<template>
  <svg class="mosaic" :width="size" :height="size" viewBox="0 0 11 11" aria-hidden="true" focusable="false">
    <rect width="11" height="11" rx=".7" fill="#241a12" />
    <rect v-for="t in tiles" :key="t.k" :x="t.x" :y="t.y" width=".84" height=".84" rx=".12" :fill="t.fill" style="transition: fill 1s" />
  </svg>
</template>

<style scoped>.mosaic { flex: none; display: block }</style>
