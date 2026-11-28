<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { api } from '../api'
import { pushToast, refreshUnread } from '../store'

const router = useRouter()
const items = ref([])
const counts = ref({ like: 0, comment: 0, ai: 0, mention: 0, friend: 0 })
const loading = ref(false)
const tab = ref('all')

const tabs = [
  { key: 'all', name: '全部' },
  { key: 'like', name: '赞' },
  { key: 'comment', name: '评论' },
  { key: 'ai', name: 'AI' },
  { key: 'mention', name: '@我' },
  { key: 'friend', name: '好友' }
]

const typeMeta = {
  like: { icon: '👍', label: '赞', tone: 'rose' },
  comment: { icon: '💬', label: '评论', tone: 'sky' },
  reply: { icon: '↩', label: '回复', tone: 'sky' },
  ai: { icon: '✦', label: '小墙AI', tone: 'violet' },
  mention: { icon: '@', label: '提及', tone: 'teal' },
  friend: { icon: '👥', label: '好友', tone: 'amber' }
}

function metaOf(type) {
  return typeMeta[type] || { icon: '🔔', label: '通知', tone: 'gray' }
}

const filtered = computed(() => {
  if (tab.value === 'all') return items.value
  if (tab.value === 'comment') return items.value.filter((i) => i.type === 'comment' || i.type === 'reply')
  return items.value.filter((i) => i.type === tab.value)
})

async function load() {
  loading.value = true
  try {
    const res = await api.interactions()
    items.value = res.interactions || []
    counts.value = res.counts || counts.value
    if ((res.unread || 0) > 0) {
      await api.readAllInteractions()
      items.value = items.value.map((i) => ({ ...i, read: true }))
      refreshUnread()
    }
  } catch {
    /* 忽略 */
  } finally {
    loading.value = false
  }
}

onMounted(load)

async function markAllRead() {
  try {
    await api.readAllInteractions()
    items.value = items.value.map((i) => ({ ...i, read: true }))
    refreshUnread()
    pushToast('已全部标记为已读')
  } catch (error) {
    pushToast(error.message || '操作失败', 'error')
  }
}

function open(item) {
  if (item.type === 'friend' && item.friendId) {
    router.push(`/m/friends/${item.friendId}`)
    return
  }
  if (item.postId) router.push(`/m/post/${item.postId}`)
}

function timeText(ts) {
  const diff = Date.now() - ts
  const min = Math.floor(diff / 60000)
  if (min < 1) return '刚刚'
  if (min < 60) return min + ' 分钟前'
  const hour = Math.floor(min / 60)
  if (hour < 24) return hour + ' 小时前'
  return Math.floor(hour / 24) + ' 天前'
}

function tabUnread(key) {
  if (key === 'all') return Object.values(counts.value).reduce((a, b) => a + b, 0)
  return counts.value[key] || 0
}
</script>

<template>
  <div class="interactions">
    <header class="nav">
      <button class="nav-icon" aria-label="返回" @click="router.back()">
        <svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6" /></svg>
      </button>
      <span class="nav-title">互动消息</span>
      <button class="nav-action" @click="markAllRead">全部已读</button>
    </header>

    <div class="tabs">
      <button
        v-for="t in tabs"
        :key="t.key"
        class="tab"
        :class="{ on: tab === t.key }"
        @click="tab = t.key"
      >
        {{ t.name }}
        <i v-if="tabUnread(t.key)" class="t-dot">{{ tabUnread(t.key) }}</i>
      </button>
    </div>

    <div v-if="loading" class="empty">加载中…</div>
    <div v-else-if="!filtered.length" class="empty">
      <span>💬</span>
      <p>还没有互动消息<br />有人赞你、评论你或提到你时会出现在这里</p>
    </div>

    <div class="list">
      <button v-for="item in filtered" :key="item.id" class="item" :class="{ unread: !item.read }" @click="open(item)">
        <span class="i-icon" :class="metaOf(item.type).tone">{{ metaOf(item.type).icon }}</span>
        <span class="i-main">
          <span class="i-top">
            <strong>{{ item.actorName }}</strong>
            <time>{{ timeText(item.createdAt) }}</time>
          </span>
          <span class="i-text">{{ item.text }}</span>
        </span>
        <i v-if="!item.read" class="i-dot"></i>
      </button>
    </div>
  </div>
</template>

<style scoped>
.interactions {
  padding: 10px 0 24px;
}

.nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 16px 12px;
}

.nav-icon {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: var(--c-glass-strong);
  border: 1px solid var(--c-line);
  display: flex;
  align-items: center;
  justify-content: center;
}

.nav-icon svg {
  width: 18px;
  height: 18px;
  fill: none;
  stroke: var(--c-ink);
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.nav-title {
  font-size: 15px;
  font-weight: 800;
}

.nav-action {
  font-size: 12px;
  font-weight: 600;
  color: var(--c-primary-deep);
  padding: 6px 4px;
}

.tabs {
  display: flex;
  gap: 8px;
  padding: 0 16px 10px;
  overflow-x: auto;
}

.tab {
  position: relative;
  flex: none;
  height: 30px;
  padding: 0 13px;
  border-radius: 999px;
  background: var(--c-surface-2);
  border: 1px solid var(--c-line);
  font-size: 12px;
  font-weight: 600;
  color: var(--c-ink-2);
}

.tab.on {
  background: var(--c-primary);
  border-color: var(--c-primary);
  color: #fff;
}

.t-dot {
  margin-left: 4px;
  font-style: normal;
  font-size: 9px;
  font-weight: 700;
}

.empty {
  padding: 48px 20px;
  text-align: center;
  font-size: 12px;
  line-height: 1.8;
  color: var(--c-ink-3);
}

.empty span {
  font-size: 32px;
  display: block;
  margin-bottom: 8px;
}

.list {
  display: flex;
  flex-direction: column;
}

.item {
  display: flex;
  align-items: flex-start;
  gap: 11px;
  padding: 12px 16px;
  background: var(--c-surface);
  border-bottom: 1px solid var(--c-line);
  text-align: left;
}

.i-icon {
  width: 36px;
  height: 36px;
  flex: none;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 15px;
}

.i-icon.rose { background: rgba(244, 63, 94, 0.14); }
.i-icon.sky { background: var(--c-sky-soft); }
.i-icon.violet { background: rgba(124, 108, 240, 0.16); }
.i-icon.teal { background: var(--c-primary-soft); }
.i-icon.amber { background: var(--c-warm-soft); }
.i-icon.gray { background: var(--c-surface-2); }

.i-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.i-top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.i-top strong {
  font-size: 13.5px;
}

.i-top time {
  flex: none;
  font-size: 10px;
  color: var(--c-ink-3);
}

.i-text {
  font-size: 12px;
  color: var(--c-ink-2);
  line-height: 1.5;
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.i-dot {
  width: 7px;
  height: 7px;
  flex: none;
  align-self: center;
  border-radius: 50%;
  background: #fa5151;
}
</style>