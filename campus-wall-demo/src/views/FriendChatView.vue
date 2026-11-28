<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Avatar from '../components/Avatar.vue'
import { currentUser, pushToast } from '../store'
import { api, getToken } from '../api'

const route = useRoute()
const router = useRouter()
const friend = ref(null)
const messages = ref([])
const relation = ref({ isFriend: false, pendingDirection: null, remaining: 2 })
const input = ref('')
const preview = ref('')
const listRef = ref(null)
const sending = ref(false)
const accepting = ref(false)
let pollTimer = null

function scrollBottom() {
  nextTick(() => {
    if (listRef.value) listRef.value.scrollTop = listRef.value.scrollHeight
  })
}

async function loadFriend() {
  try {
    const token = getToken()
    const resp = await fetch(`/api/users/${route.params.id}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    })
    if (resp.ok) friend.value = (await resp.json()).user
  } catch {
    /* 忽略 */
  }
}

async function loadMessages(silent = false) {
  try {
    const res = await api.friendMessages(route.params.id)
    const prevLen = messages.value.length
    messages.value = res.messages || []
    if (res.relation) relation.value = res.relation
    if (!silent || messages.value.length > prevLen) scrollBottom()
  } catch (error) {
    if (!silent) pushToast(error.message || '加载失败', 'error')
  }
}

function startPolling() {
  stopPolling()
  pollTimer = window.setInterval(() => {
    if (document.visibilityState === 'visible') loadMessages(true)
  }, 4000)
}

function stopPolling() {
  if (pollTimer) {
    window.clearInterval(pollTimer)
    pollTimer = null
  }
}

onMounted(() => {
  loadFriend()
  loadMessages()
  startPolling()
})

onBeforeUnmount(stopPolling)

async function send() {
  const text = input.value.trim()
  if (!text || sending.value) return
  sending.value = true
  try {
    const res = await api.sendFriendMessage(route.params.id, text)
    messages.value.push(res.message)
    input.value = ''
    scrollBottom()
    if (res.remaining !== undefined && res.remaining !== null) {
      relation.value.remaining = res.remaining
      if (res.remaining === 0) {
        pushToast('已用完 2 条消息额度，添加好友后可无限聊天')
      }
    }
  } catch (error) {
    pushToast(error.message || '发送失败', 'error')
  } finally {
    sending.value = false
  }
}

async function acceptRequest() {
  if (accepting.value) return
  accepting.value = true
  try {
    await api.acceptFriend(route.params.id)
    relation.value.isFriend = true
    relation.value.pendingDirection = null
    relation.value.remaining = null
    pushToast('已添加好友，可以无限聊天了')
  } catch (error) {
    pushToast(error.message || '操作失败', 'error')
  } finally {
    accepting.value = false
  }
}

async function requestFriend() {
  if (!friend.value?.uid) return
  try {
    const res = await api.addFriend({ uid: friend.value.uid })
    if (res.status === 'accepted') {
      relation.value.isFriend = true
      relation.value.pendingDirection = null
      relation.value.remaining = null
      pushToast('已添加好友')
    } else {
      relation.value.pendingDirection = 'out'
      pushToast('好友请求已发送')
    }
  } catch (error) {
    pushToast(error.message || '操作失败', 'error')
  }
}

function timeText(ts) {
  const d = new Date(ts)
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`
}
</script>

<template>
  <div class="chat">
    <header class="nav">
      <button class="nav-icon" aria-label="返回" @click="router.back()">
        <svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6" /></svg>
      </button>
      <div class="who">
        <Avatar :src="friend?.avatar" :name="friend?.nickname" :size="30" />
        <span>{{ friend?.nickname || '好友' }}</span>
      </div>
      <div class="nav-space"></div>
    </header>

    <div v-if="!relation.isFriend" class="relation-bar">
      <div class="rb-text">
        <strong v-if="relation.pendingDirection === 'in'">对方请求加你为好友</strong>
        <strong v-else-if="relation.pendingDirection === 'out'">好友请求已发送，等待对方接受</strong>
        <strong v-else>你们还不是好友</strong>
        <em v-if="relation.remaining !== null">还可以发送 {{ relation.remaining }} 条消息，添加好友后不限</em>
      </div>
      <button v-if="relation.pendingDirection === 'in'" class="rb-btn" :disabled="accepting" @click="acceptRequest">
        {{ accepting ? '处理中…' : '接受' }}
      </button>
      <button v-else-if="relation.pendingDirection !== 'out'" class="rb-btn" @click="requestFriend">添加好友</button>
    </div>
    <div v-else class="friend-tag">已是好友 · 无限畅聊</div>

    <div ref="listRef" class="msg-list">
      <div
        v-for="msg in messages"
        :key="msg.id"
        class="msg-row"
        :class="{ mine: msg.fromId === currentUser.id }"
      >
        <div class="bubble" :class="{ 'img-bubble': msg.images && msg.images.length }">
          <template v-if="msg.images && msg.images.length">
            <img v-for="(img, i) in msg.images" :key="i" :src="img" alt="图片" loading="lazy" @click="preview = img" />
          </template>
          <span v-else>{{ msg.body }}</span>
        </div>
        <span class="time">{{ timeText(msg.createdAt) }}</span>
      </div>
      <p v-if="!messages.length" class="empty">和对方打个招呼吧</p>
    </div>

    <div v-if="preview" class="img-view" @click.self="preview = ''">
      <img :src="preview" alt="预览" />
      <button class="iv-close" aria-label="关闭" @click="preview = ''">×</button>
    </div>

    <div class="composer">
      <input
        v-model="input"
        placeholder="发消息…"
        :disabled="sending"
        @keyup.enter="send"
      />
      <button :disabled="!input.trim() || sending" @click="send">发送</button>
    </div>
  </div>
</template>

<style scoped>
.chat {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  background: var(--c-bg);
}

.nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 14px;
  background: var(--c-glass-strong);
  border-bottom: 1px solid var(--c-line);
}

.nav-icon {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  border: 1px solid var(--c-line);
  background: var(--c-surface);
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

.who {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 700;
}

.nav-space {
  width: 34px;
}

.relation-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 14px;
  background: var(--c-primary-soft);
  border-bottom: 1px solid var(--c-line);
}

.rb-text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.rb-text strong {
  font-size: 12.5px;
  color: var(--c-primary-deep);
}

.rb-text em {
  font-style: normal;
  font-size: 10.5px;
  color: var(--c-ink-2);
}

.rb-btn {
  flex: none;
  height: 30px;
  padding: 0 14px;
  border-radius: 999px;
  background: linear-gradient(135deg, var(--c-primary), var(--c-accent-2));
  color: #fff;
  font-size: 11.5px;
  font-weight: 700;
}

.rb-btn:disabled {
  opacity: 0.6;
}

.friend-tag {
  padding: 6px 14px;
  text-align: center;
  font-size: 10px;
  color: var(--c-ink-3);
  background: var(--c-surface);
  border-bottom: 1px solid var(--c-line);
}

.msg-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.msg-row {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 3px;
}

.msg-row.mine {
  align-items: flex-end;
}

.bubble {
  max-width: 74%;
  padding: 10px 13px;
  border-radius: 14px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  font-size: 13.5px;
  line-height: 1.55;
  color: var(--c-ink-2);
  word-break: break-word;
}

.msg-row.mine .bubble {
  background: linear-gradient(135deg, var(--c-primary), var(--c-accent-2));
  border-color: transparent;
  color: #fff;
}

.bubble.img-bubble {
  max-width: 62%;
  padding: 0;
  background: transparent;
  border: none;
  overflow: hidden;
  border-radius: 14px;
}

.bubble.img-bubble img {
  display: block;
  width: 100%;
  border-radius: 14px;
}

.img-view {
  position: fixed;
  inset: 0;
  z-index: 90;
  background: rgba(4, 12, 11, 0.94);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
}

.img-view img {
  max-width: 100%;
  max-height: 82vh;
  object-fit: contain;
  border-radius: 10px;
}

.iv-close {
  position: absolute;
  top: 18px;
  right: 18px;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.16);
  color: #fff;
  font-size: 19px;
}

.time {
  font-size: 9px;
  color: var(--c-ink-3);
}

.empty {
  margin: auto;
  font-size: 12px;
  color: var(--c-ink-3);
}

.composer {
  display: flex;
  gap: 8px;
  padding: 10px 14px calc(10px + env(safe-area-inset-bottom));
  background: var(--c-glass-strong);
  border-top: 1px solid var(--c-line);
}

.composer input {
  flex: 1;
  height: 42px;
  padding: 0 14px;
  border-radius: 12px;
  border: 1px solid var(--c-line);
  background: var(--c-surface-2);
  outline: none;
  font-size: 13px;
}

.composer button {
  flex: none;
  padding: 0 18px;
  border-radius: 12px;
  background: linear-gradient(135deg, var(--c-primary), var(--c-accent-2));
  color: #fff;
  font-size: 13px;
  font-weight: 700;
}

.composer button:disabled {
  opacity: 0.5;
}
</style>