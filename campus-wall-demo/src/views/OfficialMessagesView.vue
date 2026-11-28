<script setup>
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { api } from '../api'
import { pushToast, refreshUnread } from '../store'

const router = useRouter()
const messages = ref([])
const loading = ref(false)

const typeMeta = {
  welcome: { icon: '✦', label: '欢迎', tone: 'teal' },
  security: { icon: '⛨', label: '账号安全', tone: 'amber' },
  admin: { icon: '📢', label: '平台通知', tone: 'violet' }
}

function metaOf(type) {
  return typeMeta[type] || { icon: '🔔', label: '通知', tone: 'gray' }
}

async function load() {
  loading.value = true
  try {
    const res = await api.systemMessages()
    messages.value = res.messages || []
    if ((res.unread || 0) > 0) {
      await api.readAllSystemMessages()
      messages.value = messages.value.map((m) => ({ ...m, read: true }))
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
    await api.readAllSystemMessages()
    messages.value = messages.value.map((m) => ({ ...m, read: true }))
    refreshUnread()
    pushToast('已全部标记为已读')
  } catch (error) {
    pushToast(error.message || '操作失败', 'error')
  }
}

function timeText(ts) {
  const d = new Date(ts)
  const now = new Date()
  const sameDay = d.toDateString() === now.toDateString()
  const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  if (sameDay) return hm
  return `${d.getMonth() + 1}-${d.getDate()} ${hm}`
}
</script>

<template>
  <div class="notices">
    <header class="nav">
      <button class="nav-icon" aria-label="返回" @click="router.back()">
        <svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6" /></svg>
      </button>
      <span class="nav-title">消息中心</span>
      <button class="nav-action" @click="markAllRead">全部已读</button>
    </header>

    <p class="guard-tip">官方通知 · 账号安全与平台消息，由吐职院校园墙团队发出</p>

    <div v-if="loading" class="empty">加载中…</div>
    <div v-else-if="!messages.length" class="empty">
      <span>🔔</span>
      <p>暂无官方通知<br />注册、修改密码等操作提示会出现在这里</p>
    </div>

    <div class="notice-list">
      <article v-for="item in messages" :key="item.id" class="notice-card" :class="{ unread: !item.read }">
        <span class="n-icon" :class="metaOf(item.type).tone">{{ metaOf(item.type).icon }}</span>
        <div class="n-main">
          <div class="n-top">
            <strong>{{ item.title }}</strong>
            <time>{{ timeText(item.createdAt) }}</time>
          </div>
          <p>{{ item.body }}</p>
          <span class="n-tag">{{ metaOf(item.type).label }}</span>
        </div>
        <i v-if="!item.read" class="n-dot"></i>
      </article>
    </div>
  </div>
</template>

<style scoped>
.notices {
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

.guard-tip {
  margin: 0 16px 12px;
  padding: 10px 12px;
  border-radius: 12px;
  background: var(--c-primary-soft);
  font-size: 10.5px;
  line-height: 1.6;
  color: var(--c-primary-deep);
}

.empty {
  padding: 46px 20px;
  text-align: center;
  font-size: 12px;
  line-height: 1.8;
  color: var(--c-ink-3);
}

.empty span {
  font-size: 30px;
  display: block;
  margin-bottom: 8px;
}

.notice-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 0 16px;
}

.notice-card {
  display: flex;
  gap: 11px;
  padding: 13px 14px;
  border-radius: 16px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  box-shadow: var(--shadow-card);
}

.notice-card.unread {
  border-color: var(--c-primary);
}

.n-icon {
  width: 34px;
  height: 34px;
  flex: none;
  border-radius: 11px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 15px;
}

.n-icon.teal { background: var(--c-primary-soft); color: var(--c-primary-deep); }
.n-icon.amber { background: var(--c-warm-soft); color: #d97706; }
.n-icon.violet { background: rgba(124, 108, 240, 0.16); color: #8b7ff5; }
.n-icon.gray { background: var(--c-surface-2); color: var(--c-ink-3); }

.n-main {
  flex: 1;
  min-width: 0;
}

.n-top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.n-top strong {
  font-size: 14px;
}

.n-top time {
  flex: none;
  font-size: 10px;
  color: var(--c-ink-3);
}

.n-main p {
  font-size: 12px;
  line-height: 1.65;
  color: var(--c-ink-2);
  margin-top: 4px;
  white-space: pre-wrap;
}

.n-tag {
  display: inline-block;
  margin-top: 7px;
  font-size: 9px;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 999px;
  background: var(--c-surface-2);
  color: var(--c-ink-3);
}

.n-dot {
  width: 7px;
  height: 7px;
  flex: none;
  align-self: center;
  border-radius: 50%;
  background: #fa5151;
}
</style>