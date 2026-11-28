<script setup>
const emit = defineEmits(['pick', 'close'])

const emojis = [
  '😀', '😁', '😂', '🤣', '😊', '😍', '😘', '😎', '🤔', '😅',
  '😭', '😡', '🥰', '😴', '🤗', '😜', '👍', '👏', '🙏', '💪',
  '🎉', '❤️', '🔥', '✨', '🌙', '☀️', '🍜', '🍉', '📚', '🏀',
  '🎵', '🚴', '🐶', '🐱', '🌳', '🌈', '💡', '📌', '✅', '🤝'
]
</script>

<template>
  <div class="ep-mask" @click.self="emit('close')">
    <div class="ep-sheet">
      <div class="ep-head">
        <strong>表情</strong>
        <button class="ep-close" aria-label="关闭" @click="emit('close')">×</button>
      </div>
      <div class="ep-grid">
        <button v-for="emoji in emojis" :key="emoji" class="ep-item" @click="emit('pick', emoji)">
          {{ emoji }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.ep-mask {
  position: fixed;
  inset: 0;
  z-index: 85;
  background: rgba(9, 42, 40, 0.45);
  display: flex;
  align-items: flex-end;
}

.ep-sheet {
  width: 100%;
  padding: 12px 16px calc(16px + env(safe-area-inset-bottom));
  border-radius: 24px 24px 0 0;
  background: var(--c-surface);
}

.ep-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

.ep-head strong {
  font-size: 16px;
}

.ep-close {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: var(--c-surface-2);
  color: var(--c-ink-2);
  font-size: 18px;
}

.ep-grid {
  display: grid;
  grid-template-columns: repeat(8, 1fr);
  gap: 4px;
}

.ep-item {
  height: 40px;
  border-radius: 10px;
  font-size: 22px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.14s ease, transform 0.14s ease;
}

.ep-item:active {
  background: var(--c-surface-2);
  transform: scale(0.9);
}
</style>