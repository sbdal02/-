<script setup>
import { defineAsyncComponent, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import Avatar from '../components/Avatar.vue'
import { api } from '../api'

const QrHub = defineAsyncComponent(() => import('../components/QrHub.vue'))

const router = useRouter()
const chats = ref([])
const markets = ref([])
const loading = ref(false)
const activeMessage = ref(null)
const menuOpen = ref(false)
const qrMode = ref('')

const interactionUnread = ref(0)
const noticeUnread = ref(0)

async function loadMessages() {
  loading.value = true
  try {
    const [chatRes, marketRes, interRes, sysRes] = await Promise.all([api.chats(), api.messages(), api.interactions(), api.systemMessages()])
    chats.value = chatRes.chats || []
    markets.value = marketRes.messages || []
    interactionUnread.value = interRes.unread || 0
    noticeUnread.value = sysRes.unread || 0
  } catch {
    /* 未登录或网络异常 */
  } finally {
    loading.value = false
  }
}

onMounted(loadMessages)

function openChat(chat) {
  router.push(`/m/friends/${chat.id}`)
}

function chatStatusText(chat) {
  if (chat.isFriend) return ''
  if (chat.pendingDirection === 'in') return '对方请求加你为好友'
  if (chat.pendingDirection === 'out') return '好友请求已发送'
  return '还不是好友'
}

async function openMessage(message) {
  activeMessage.value = message
  if (message.read) return
  try {
    await api.readMessage(message.id)
  } catch {
    /* 忽略 */
  }
  message.read = true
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

function openHub(mode) {
  menuOpen.value = false
  qrMode.value = mode
}

function onAdded(friend) {
  qrMode.value = ''
  if (friend && friend.id) {
    router.push(`/m/friends/${friend.id}`)
  } else {
    router.push('/m/friends')
  }
}

function onAgent() {
  qrMode.value = ''
  router.push('/m/agent')
}
</script>

<template>
  <div class="messages">
    <header class="head">
      <div>
        <p class="kicker">INBOX</p>
        <h2>消息</h2>
      </div>
      <button class="header-add" aria-label="扫一扫或添加好友" @click="menuOpen = true">
        <svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" /></svg>
      </button>
    </header>

    <button class="notice-entry" @click="router.push('/m/notices')">
      <span class="ne-avatar">
        <svg viewBox="0 0 24 24"><path d="M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8M13.7 21a2 2 0 0 1-3.4 0" /></svg>
      </span>
      <span class="ne-main">
        <strong>消息中心 <em class="official">官方</em></strong>
        <p>{{ noticeUnread ? `${noticeUnread} 条官方通知` : '账号安全、平台公告与系统通知' }}</p>
      </span>
      <span v-if="noticeUnread" class="ne-badge">{{ noticeUnread > 99 ? '99+' : noticeUnread }}</span>
      <svg class="chev" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6" /></svg>
    </button>

    <button class="interaction-entry" @click="router.push('/m/interactions')">
      <span class="ie-icon">💬</span>
      <span class="ie-main">
        <strong>互动消息</strong>
        <p>{{ interactionUnread ? `${interactionUnread} 条新互动` : '赞、评论、@我和小墙AI 的回复' }}</p>
      </span>
      <span v-if="interactionUnread" class="ie-badge">{{ interactionUnread > 99 ? '99+' : interactionUnread }}</span>
      <svg class="chev" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6" /></svg>
    </button>

    <div v-if="!chats.length && !markets.length" class="empty-chat">
      <span>💬</span>
      <p>{{ loading ? '加载中…' : '还没有会话，点右上角扫一扫加同学好友' }}</p>
    </div>
    <div v-if="chats.length" class="chat-list">
      <button
        v-for="chat in chats"
        :key="chat.id"
        class="chat-item"
        :class="{ unread: chat.unread }"
        @click="openChat(chat)"
      >
        <Avatar :src="chat.avatar" :name="chat.remark || chat.nickname" :size="40" />
        <div class="c-main">
          <div class="c-top">
            <strong>
              <em v-if="chat.pinned" class="pin-tag">置顶</em>
              {{ chat.remark || chat.nickname }}
            </strong>
            <span class="c-time">
              <svg v-if="chat.muted" class="mute-icon" viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9H4z" /><path d="M17 9a3 3 0 0 1 0 6" /></svg>
              {{ chat.lastTime ? timeText(chat.lastTime) : '' }}
            </span>
          </div>
          <p>{{ chat.lastMessage || chatStatusText(chat) || '打个招呼吧' }}</p>
        </div>
        <em v-if="chat.unread" class="num">{{ chat.unread }}</em>
        <span v-else-if="!chat.isFriend" class="tag-req" :class="{ inbound: chat.pendingDirection === 'in' }">
          {{ chat.pendingDirection === 'in' ? '好友请求' : '待接受' }}
        </span>
      </button>
    </div>

    <p v-if="markets.length" class="sec-label">市场咨询</p>
    <div class="chat-list">
      <button
        v-for="m in markets"
        :key="m.id"
        class="chat-item"
        :class="{ unread: !m.read }"
        @click="openMessage(m)"
      >
        <div class="c-avatar">{{ (m.fromName || '同').slice(0, 1) }}</div>
        <div class="c-main">
          <div class="c-top">
            <strong>{{ m.fromName }}</strong>
            <span>{{ timeText(m.createdAt) }}</span>
          </div>
          <p>{{ m.body }}</p>
        </div>
        <em v-if="!m.read">新</em>
      </button>
    </div>
    <p class="footnote">好友会话与市场咨询均实时同步 · 未加好友最多可发 2 条消息</p>

    <div v-if="activeMessage" class="overlay" @click.self="activeMessage = null">
      <div class="detail-sheet">
        <div class="ds-head">
          <strong>{{ activeMessage.fromName }}</strong>
          <button class="ds-close" @click="activeMessage = null">×</button>
        </div>
        <p class="ds-body">{{ activeMessage.body }}</p>
        <p class="ds-time">{{ timeText(activeMessage.createdAt) }}</p>
      </div>
    </div>

    <transition name="fade">
      <div v-if="menuOpen" class="mask" @click.self="menuOpen = false">
        <div class="sheet">
          <div class="sheet-handle"></div>
          <button class="sheet-item" @click="openHub('scan')">
            <svg viewBox="0 0 24 24"><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M4 12h16" /></svg>
            <span>扫一扫</span>
          </button>
          <button class="sheet-item" @click="openHub('mine')">
            <svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><path d="M14 14h3v3h-3zM20 14h1M14 20h1M18 18h3v3h-1" /></svg>
            <span>我的二维码</span>
          </button>
          <button class="sheet-cancel" @click="menuOpen = false">取消</button>
        </div>
      </div>
    </transition>

    <QrHub v-if="qrMode" :mode="qrMode" @close="qrMode = ''" @added="onAdded" @agent="onAgent" />
  </div>
</template>

<style scoped>
.messages {
  padding: 22px 16px 10px;
}

.head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  margin-bottom: 16px;
}

.kicker {
  font-size: 10px;
  letter-spacing: 0.22em;
  color: var(--c-primary-deep);
  font-weight: 700;
  margin-bottom: 6px;
}

.head h2 {
  font-size: 25px;
  letter-spacing: -0.03em;
}

.chat-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.notice-entry {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 11px 13px;
  margin-bottom: 10px;
  border-radius: 15px;
  background: linear-gradient(135deg, var(--c-primary-soft), rgba(56, 189, 248, 0.1));
  border: 1px solid var(--c-line);
  text-align: left;
}

.ne-avatar {
  width: 40px;
  height: 40px;
  flex: none;
  border-radius: 50%;
  background: linear-gradient(145deg, var(--c-primary), #38bdf8);
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 5px 14px rgba(14, 165, 164, 0.24);
}

.ne-avatar svg {
  width: 20px;
  height: 20px;
  fill: none;
  stroke: #fff;
  stroke-width: 1.9;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.ne-main {
  flex: 1;
  min-width: 0;
}

.ne-main strong {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
}

.official {
  font-style: normal;
  font-size: 9px;
  font-weight: 700;
  color: var(--c-primary-deep);
  background: var(--c-primary-soft);
  border-radius: 5px;
  padding: 1px 5px;
}

.ne-main p {
  font-size: 10.5px;
  color: var(--c-ink-3);
  margin-top: 3px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ne-badge {
  flex: none;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 999px;
  background: #fa5151;
  color: #fff;
  font-size: 9.5px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
}

.notice-entry .chev {
  width: 15px;
  height: 15px;
  flex: none;
  fill: none;
  stroke: var(--c-ink-3);
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
  opacity: 0.5;
}

.interaction-entry {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 11px 13px;
  margin-bottom: 10px;
  border-radius: 15px;
  background: linear-gradient(135deg, var(--c-primary-soft), rgba(56, 189, 248, 0.1));
  border: 1px solid var(--c-line);
  text-align: left;
}

.ie-icon {
  width: 40px;
  height: 40px;
  flex: none;
  border-radius: 13px;
  background: linear-gradient(145deg, var(--c-primary), #38bdf8);
  font-size: 17px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.ie-main {
  flex: 1;
  min-width: 0;
}

.ie-main strong {
  font-size: 14px;
}

.ie-main p {
  font-size: 10.5px;
  color: var(--c-ink-3);
  margin-top: 3px;
}

.ie-badge {
  flex: none;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 999px;
  background: #fa5151;
  color: #fff;
  font-size: 9.5px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
}

.interaction-entry .chev {
  width: 15px;
  height: 15px;
  flex: none;
  fill: none;
  stroke: var(--c-ink-3);
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
  opacity: 0.5;
}

.chat-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 11px 13px;
  border-radius: 15px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  text-align: left;
}

.chat-item.unread {
  background: var(--c-primary-soft);
}

.c-avatar {
  width: 40px;
  height: 40px;
  flex: none;
  border-radius: 13px;
  background: linear-gradient(145deg, var(--c-primary), #38bdf8);
  color: #fff;
  font-size: 15px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
}

.c-main {
  flex: 1;
  min-width: 0;
}

.c-top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
}

.c-top strong {
  font-size: 13px;
}

.c-top span {
  font-size: 9.5px;
  color: var(--c-ink-3);
}

.c-time {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  flex: none;
}

.mute-icon {
  width: 12px;
  height: 12px;
  fill: none;
  stroke: var(--c-ink-3);
  stroke-width: 2;
  stroke-linejoin: round;
}

.pin-tag {
  font-style: normal;
  font-size: 9px;
  font-weight: 700;
  color: var(--c-primary-deep);
  background: var(--c-primary-soft);
  padding: 1px 5px;
  border-radius: 5px;
  margin-right: 4px;
}

.c-main p {
  font-size: 11px;
  color: var(--c-ink-3);
  margin-top: 4px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.chat-item em {
  flex: none;
  min-width: 17px;
  height: 17px;
  padding: 0 5px;
  border-radius: 999px;
  background: #f43f5e;
  color: #fff;
  font-size: 9px;
  font-style: normal;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
}

.empty-chat {
  padding: 36px 0;
  text-align: center;
}

.empty-chat span {
  font-size: 34px;
}

.empty-chat p {
  margin-top: 10px;
  font-size: 12px;
  line-height: 1.7;
  color: var(--c-ink-3);
}

.footnote {
  text-align: center;
  font-size: 9.5px;
  color: var(--c-ink-3);
  margin: 16px 0 6px;
}

.sec-label {
  font-size: 11px;
  font-weight: 700;
  color: var(--c-ink-3);
  margin: 16px 2px 8px;
}

.chat-item .num {
  flex: none;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 999px;
  background: #f43f5e;
  color: #fff;
  font-size: 9.5px;
  font-style: normal;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
}

.tag-req {
  flex: none;
  font-size: 9px;
  font-weight: 700;
  padding: 3px 7px;
  border-radius: 999px;
  background: var(--c-surface-2);
  color: var(--c-ink-3);
}

.tag-req.inbound {
  background: var(--c-primary-soft);
  color: var(--c-primary-deep);
}

.overlay {
  position: fixed;
  inset: 0;
  z-index: 50;
  background: rgba(9, 42, 40, 0.42);
  display: flex;
  align-items: flex-end;
  justify-content: center;
}

.detail-sheet {
  width: 100%;
  max-width: 480px;
  padding: 18px 18px 24px;
  border-radius: 22px 22px 0 0;
  background: var(--c-surface);
}

.ds-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.ds-head strong {
  font-size: 15px;
}

.ds-close {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: var(--c-surface-2);
  font-size: 18px;
  color: var(--c-ink-2);
}

.ds-body {
  font-size: 13.5px;
  line-height: 1.7;
  color: var(--c-ink-2);
  white-space: pre-wrap;
}

.ds-time {
  font-size: 10px;
  color: var(--c-ink-3);
  margin-top: 10px;
}

.header-add {
  width: 34px;
  height: 34px;
  flex: none;
  border-radius: 50%;
  background: var(--c-glass-strong);
  border: 1px solid var(--c-line);
  box-shadow: var(--shadow-sm);
  display: flex;
  align-items: center;
  justify-content: center;
  transition: transform 0.16s ease;
}

.header-add:active {
  transform: scale(0.92);
}

.header-add svg {
  width: 17px;
  height: 17px;
  fill: none;
  stroke: var(--c-ink);
  stroke-width: 2;
  stroke-linecap: round;
}

.mask {
  position: fixed;
  inset: 0;
  z-index: 70;
  background: rgba(9, 42, 40, 0.45);
  display: flex;
  align-items: flex-end;
}

.sheet {
  width: 100%;
  padding: 10px 16px calc(16px + env(safe-area-inset-bottom));
  border-radius: 24px 24px 0 0;
  background: var(--c-surface);
}

.sheet-handle {
  width: 36px;
  height: 4px;
  margin: 0 auto 12px;
  border-radius: 999px;
  background: var(--c-line-strong);
}

.sheet-item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 15px 6px;
  border-bottom: 1px solid var(--c-line);
  text-align: left;
  font-size: 15px;
  font-weight: 500;
}

.sheet-item svg {
  width: 20px;
  height: 20px;
  flex: none;
  fill: none;
  stroke: var(--c-ink-2);
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.sheet-cancel {
  width: 100%;
  padding: 15px 6px 6px;
  font-size: 15px;
  color: var(--c-ink-3);
}
</style>