<script setup>
import { onMounted, ref } from 'vue'
import Avatar from './Avatar.vue'
import { api } from '../api'

const emit = defineEmits(['select', 'close'])
const friends = ref([])
const loading = ref(false)

onMounted(async () => {
  loading.value = true
  try {
    const res = await api.friends()
    friends.value = res.friends || []
  } catch {
    /* 忽略 */
  } finally {
    loading.value = false
  }
})

function pickAi() {
  emit('select', { type: 'ai', id: 'ai', name: '小墙AI' })
}

function pickUser(friend) {
  emit('select', { type: 'user', id: friend.id, name: friend.nickname })
}
</script>

<template>
  <div class="mk-mask" @click.self="emit('close')">
    <div class="mk-sheet">
      <div class="mk-head">
        <strong>提及谁</strong>
        <button class="mk-close" aria-label="关闭" @click="emit('close')">×</button>
      </div>

      <button class="mk-ai" @click="pickAi">
        <span class="ai-avatar">✦</span>
        <span class="mk-text">
          <strong>小墙AI</strong>
          <em>让 AI 看看内容并评论</em>
        </span>
      </button>

      <p class="mk-label">我的好友</p>
      <p v-if="loading" class="mk-empty">加载中…</p>
      <p v-else-if="!friends.length" class="mk-empty">还没有好友，去消息页扫一扫添加</p>
      <div v-else class="mk-list">
        <button v-for="friend in friends" :key="friend.id" class="mk-row" @click="pickUser(friend)">
          <Avatar :src="friend.avatar" :name="friend.nickname" :size="34" />
          <span>{{ friend.nickname }}</span>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.mk-mask {
  position: fixed;
  inset: 0;
  z-index: 85;
  background: rgba(9, 42, 40, 0.45);
  display: flex;
  align-items: flex-end;
}

.mk-sheet {
  width: 100%;
  max-height: 70vh;
  overflow-y: auto;
  padding: 12px 16px calc(16px + env(safe-area-inset-bottom));
  border-radius: 24px 24px 0 0;
  background: var(--c-surface);
}

.mk-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.mk-head strong {
  font-size: 16px;
}

.mk-close {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: var(--c-surface-2);
  color: var(--c-ink-2);
  font-size: 18px;
}

.mk-ai {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 12px;
  border-radius: 14px;
  background: linear-gradient(135deg, var(--c-primary-soft), rgba(56, 189, 248, 0.12));
  border: 1px solid var(--c-line);
  text-align: left;
}

.ai-avatar {
  width: 34px;
  height: 34px;
  flex: none;
  border-radius: 50%;
  background: linear-gradient(145deg, var(--c-primary), #38bdf8);
  color: #fef3c7;
  font-size: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.mk-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.mk-text strong {
  font-size: 14px;
}

.mk-text em {
  font-style: normal;
  font-size: 10.5px;
  color: var(--c-ink-3);
}

.mk-label {
  font-size: 11px;
  font-weight: 700;
  color: var(--c-ink-3);
  margin: 14px 2px 8px;
}

.mk-empty {
  padding: 16px 4px;
  font-size: 11.5px;
  color: var(--c-ink-3);
}

.mk-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.mk-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border-radius: 12px;
  text-align: left;
  font-size: 13.5px;
}

.mk-row:active {
  background: var(--c-surface-2);
}
</style>