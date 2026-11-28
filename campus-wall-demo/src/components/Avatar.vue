<script setup>
import { computed } from 'vue'

const props = defineProps({
  src: { type: String, default: '' },
  name: { type: String, default: '' },
  size: { type: Number, default: 40 }
})

const isUrl = computed(() => {
  const value = props.src || ''
  return /^(https?:)?\/\//.test(value) || value.startsWith('/uploads')
})

const text = computed(() => (props.name || props.src || '同').slice(0, 1))
</script>

<template>
  <img
    v-if="isUrl"
    :src="src"
    class="av-img"
    :style="{ width: size + 'px', height: size + 'px' }"
    alt="头像"
  />
  <span
    v-else
    class="av-text"
    :style="{ width: size + 'px', height: size + 'px', fontSize: size * 0.4 + 'px' }"
  >
    {{ text }}
  </span>
</template>

<style scoped>
.av-img {
  border-radius: 50%;
  object-fit: cover;
  display: block;
  background: var(--c-surface-2);
}

.av-text {
  border-radius: 50%;
  background: linear-gradient(145deg, var(--c-primary), #38bdf8);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
}
</style>