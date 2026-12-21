<script setup lang="ts">
// A row of tesserae that fills with the value, like a level meter.
const props = withDefaults(defineProps<{ value: number, max?: number, count?: number, tone?: 'gold' | 'good' | 'bad', small?: boolean }>(), { max: 10, count: 10, tone: 'gold', small: false })
const filled = computed(() => Math.max(0, Math.min(props.count, Math.round(props.value / props.max * props.count))))
</script>

<template>
  <span class="meter" :class="[tone, { small }]" role="img" :aria-label="`${value} out of ${max}`"><i v-for="n in count" :key="n" :class="{ on: n <= filled }" /></span>
</template>

<style scoped>
.meter { display: inline-flex; gap: 2px; vertical-align: middle }
i { width: 9px; height: 9px; border-radius: 1px; background: #253158 }
.small i { width: 6px; height: 6px }
.gold i.on { background: #e2b233; box-shadow: 0 0 6px #e2b23388 }
.good i.on { background: #3ddc97; box-shadow: 0 0 6px #3ddc9777 }
.bad i.on { background: #ff6b57; box-shadow: 0 0 6px #ff6b5777 }
</style>
