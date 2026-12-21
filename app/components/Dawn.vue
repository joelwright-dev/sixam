<script setup lang="ts">
// A wide mosaic of the sky as it is right now: every square is one tessera.
// `hour` is the time of day, 0 to 24. The sun rises at 6, crosses to the right and sets at 18; the moon and stars keep the night.
const props = withDefaults(defineProps<{ hour?: number, cols?: number, rows?: number }>(), { hour: 6, cols: 64, rows: 16 })

type RGB = [number, number, number]
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
const clamp = (v: number) => Math.max(0, Math.min(1, v))
const hash = (x: number, y: number) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n) }

// Top, middle and horizon colours for each kind of sky
const skies: Record<'night' | 'twilight' | 'day', [RGB, RGB, RGB]> = {
  night: [[8, 12, 36], [18, 22, 64], [34, 32, 92]],
  twilight: [[16, 24, 58], [112, 52, 122], [244, 150, 70]],
  day: [[24, 66, 150], [64, 124, 206], [150, 196, 236]],
}

const tiles = computed(() => {
  const { cols, rows } = props
  const hour = ((props.hour % 24) + 24) % 24
  const horizon = rows - 3
  const up = hour >= 5.5 && hour <= 18.5
  const progress = (hour - 6) / 12
  const height = up ? Math.sin(clamp(progress) * Math.PI) : 0
  const dayness = clamp((height - 0.15) / 0.45)
  const darkness = up ? 0 : clamp(Math.min((hour - 18.5 + 24) % 24, (5.5 - hour + 24) % 24) / 1.2)
  const blend = (i: 0 | 1 | 2) => up ? mix(skies.twilight[i], skies.day[i], dayness) : mix(skies.twilight[i], skies.night[i], darkness)
  const [top, middle, low] = [blend(0), blend(1), blend(2)]
  const cx = cols * (0.62 + 0.3 * clamp(progress))
  const cy = horizon - height * horizon * 0.78
  const disc = 5.2 - 2.2 * height
  const light = up ? 1 : 1 - darkness * 0.45
  const out: { k: string, x: number, y: number, fill: string, twinkle: boolean, delay: string }[] = []
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const h = hash(x, y)
      const dx = x + 0.5 - cx
      const dy = y + 0.5 - cy
      const d = up ? Math.hypot(dx, dy) : 99
      let c: RGB
      let twinkle = false
      if (y >= horizon) {
        // The ground, with the low sun's light laid across it
        c = y === horizon ? [177, 125, 24] : h > 0.5 ? [150, 48, 32] : [112, 38, 28]
        if (up && height < 0.5 && Math.abs(dx) < 8 - (y - horizon) * 2.5 && h > 0.25) c = [226, 178, 51]
        c = mix([20, 14, 12], c, light)
      }
      else if (d < disc) { c = [252, 242, 214]; twinkle = h > 0.6 }
      else if (d < disc + 1.8) { c = [246, 202, 78]; twinkle = h > 0.7 }
      else {
        const t = y / (horizon - 1)
        c = t < 0.5 ? mix(top, middle, t * 2) : mix(middle, low, (t - 0.5) * 2)
        if (up) {
          c = mix(c, [250, 206, 96], Math.max(0, 0.5 - d / (cols * 0.4)) * (1 - dayness * 0.6))
          const ray = Math.floor((Math.atan2(-dy, dx) / Math.PI + 1) * 14) % 2 === 0
          if (ray && d < 30) { c = mix(c, [250, 214, 120], Math.max(0, 0.8 - d / 30) * (1 - dayness * 0.45)); twinkle = h > 0.85 }
        }
        // Stars thin out as the day comes on; they stay off the side the words sit on
        const stars = up ? (height < 0.2 ? 0.035 * (1 - dayness) : 0) : 0.035 + darkness * 0.05
        if (y < horizon * 0.7 && x > cols * 0.42 && d > 12 && h > 1 - stars) { c = [243, 234, 215]; twinkle = true }
        // A crescent moon once the sun has gone
        if (!up) {
          const mx = x + 0.5 - cols * 0.82
          const my = y + 0.5 - rows * 0.4
          if (Math.hypot(mx, my) < 2.7 && Math.hypot(mx - 1.5, my - 0.6) > 2.4) { c = mix(c, [248, 240, 220], 0.4 + darkness * 0.6); twinkle = h > 0.5 }
        }
      }
      const shade = 0.9 + h * 0.18
      // Tiles are laid outward from the light
      const from = up ? Math.hypot(dx, dy) : Math.hypot(x - cols * 0.82, y - rows * 0.4)
      out.push({ k: `${x}-${y}`, x: x + 0.05, y: y + 0.05, fill: `rgb(${c.map(v => Math.round(Math.min(255, v * shade))).join(' ')})`, twinkle, delay: `${(from * 0.022).toFixed(2)}s, ${(2 + hash(y, x) * 5).toFixed(2)}s` })
    }
  }
  return out
})
</script>

<template>
  <svg class="dawn" :viewBox="`0 0 ${cols} ${rows}`" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
    <rect :width="cols" :height="rows" fill="#120d0a" />
    <rect v-for="t in tiles" :key="t.k" class="tile" :x="t.x" :y="t.y" width=".9" height=".9" rx=".12" :fill="t.fill" :class="{ twinkle: t.twinkle }" :style="{ animationDelay: t.delay }" />
  </svg>
</template>

<style scoped>
.dawn { display: block }
.tile { transition: fill 2s; animation: lay .7s ease both }
.tile.twinkle { animation: lay .7s ease both, twinkle 5s ease-in-out infinite }
@keyframes lay { from { opacity: 0 } }
@keyframes twinkle { 50% { opacity: .55 } }
@media (prefers-reduced-motion: reduce) { .tile, .tile.twinkle { animation: none } }
</style>
