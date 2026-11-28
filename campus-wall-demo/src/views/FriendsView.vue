<script setup>
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import QRCode from 'qrcode'
import Avatar from '../components/Avatar.vue'
import { currentUser, pushToast } from '../store'
import { api } from '../api'

const router = useRouter()
const friends = ref([])
const requests = ref([])
const loading = ref(false)
const addMode = ref(false)
const query = ref('')
const results = ref([])
const searching = ref(false)
const showQr = ref(false)
const qrUrl = ref('')

async function load() {
  loading.value = true
  try {
    const res = await api.friends()
    friends.value = res.friends || []
    requests.value = res.requests || []
  } catch (error) {
    pushToast(error.message || '加载失败', 'error')
  } finally {
    loading.value = false
  }
}

onMounted(load)

async function search() {
  if (!query.value.trim()) return
  searching.value = true
  try {
    const res = await api.searchUsers(query.value.trim())
    results.value = res.users || []
    if (!results.value.length) pushToast('没有找到匹配的用户', 'error')
  } catch (error) {
    pushToast(error.message || '搜索失败', 'error')
  } finally {
    searching.value = false
  }
}

async function add(user) {
  try {
    const res = await api.addFriend({ uid: user.uid })
    if (res.status === 'accepted') {
      user.isFriend = true
      pushToast('已添加好友')
    } else {
      user.requested = true
      pushToast('好友请求已发送，等待对方接受')
    }
    await load()
  } catch (error) {
    pushToast(error.message || '添加失败', 'error')
  }
}

async function accept(user) {
  try {
    await api.acceptFriend(user.id)
    pushToast(`已添加 ${user.nickname} 为好友`)
    await load()
  } catch (error) {
    pushToast(error.message || '操作失败', 'error')
  }
}

async function openQr() {
  showQr.value = true
  if (!qrUrl.value) {
    qrUrl.value = await QRCode.toDataURL(`tuzhiyuan://user/${currentUser.uid}`, {
      width: 220,
      margin: 1,
      color: { dark: '#0e2a29', light: '#ffffff' }
    })
  }
}

function openChat(friend) {
  router.push(`/m/friends/${friend.id}`)
}

function timeText(ts) {
  if (!ts) return ''
  const diff = Date.now() - ts
  const min = Math.floor(diff / 60000)
  if (min < 1) return '刚刚'
  if (min < 60) return min + ' 分钟前'
  const hour = Math.floor(min / 60)
  if (hour < 24) return hour + ' 小时前'
  return Math.floor(hour / 24) + ' 天前'
}
</script>

<template>
  <div class="friends">
    <header class="nav">
      <button class="nav-icon" aria-label="返回" @click="router.back()">
        <svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6" /></svg>
      </button>
      <strong>好友</strong>
      <button class="add-btn" @click="addMode = !addMode">添加</button>
    </header>

    <section class="my-card">
      <div>
        <p class="label">我的 ID</p>
        <strong>{{ currentUser.uid || '生成中' }}</strong>
        <p class="hint">好友可通过 ID 或邮箱找到你</p>
      </div>
      <button class="qr-btn" @click="openQr">
        <svg viewBox="0 0 24 24"><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v2h-2zM14 18h2v2h-2zM18 18h2v2h-2z" /></svg>
        二维码
      </button>
    </section>

    <div v-if="addMode" class="search-box">
      <input v-model="query" placeholder="输入对方 ID 或邮箱" @keyup.enter="search" />
      <button @click="search">{{ searching ? '搜索中' : '搜索' }}</button>
    </div>

    <div v-if="addMode && results.length" class="result-list">
      <div v-for="user in results" :key="user.id" class="result-item">
        <Avatar :src="user.avatar" :name="user.nickname" :size="40" />
        <div class="r-main">
          <strong>{{ user.nickname }}</strong>
          <p>{{ user.uid }} · {{ user.college || '未填写' }}</p>
        </div>
        <button class="r-add" :disabled="user.isFriend || user.requested" @click="add(user)">
          {{ user.isFriend ? '已是好友' : user.requested ? '已申请' : '添加' }}
        </button>
      </div>
    </div>

    <div v-if="requests.length" class="friend-list">
      <p class="list-title">好友请求 {{ requests.length }}</p>
      <div v-for="user in requests" :key="user.id" class="friend-item">
        <Avatar :src="user.avatar" :name="user.nickname" :size="46" />
        <div class="f-main">
          <div class="f-top">
            <strong>{{ user.nickname }}</strong>
          </div>
          <p>{{ user.uid }} 请求加你为好友</p>
        </div>
        <button class="accept-btn" @click="accept(user)">接受</button>
      </div>
    </div>

    <div class="friend-list">
      <p class="list-title">我的好友 {{ friends.length }}</p>
      <p v-if="loading" class="empty">正在加载…</p>
      <p v-else-if="!friends.length" class="empty">
        还没有好友<br />点右上角「添加」，用 ID 或邮箱找同学
      </p>
      <button v-for="friend in friends" :key="friend.id" class="friend-item" @click="openChat(friend)">
        <Avatar :src="friend.avatar" :name="friend.nickname" :size="46" />
        <div class="f-main">
          <div class="f-top">
            <strong>{{ friend.nickname }}</strong>
            <span>{{ timeText(friend.lastTime) }}</span>
          </div>
          <p>{{ friend.lastMessage || '开始聊天吧' }}</p>
        </div>
        <em v-if="friend.unread">{{ friend.unread }}</em>
      </button>
    </div>

    <div v-if="showQr" class="overlay" @click.self="showQr = false">
      <div class="qr-sheet">
        <h3>我的好友二维码</h3>
        <img v-if="qrUrl" :src="qrUrl" class="qr-img" alt="好友二维码" />
        <p class="qr-uid">{{ currentUser.uid }}</p>
        <p class="qr-tip">让同学用「添加好友」输入这个 ID，或扫码</p>
        <button class="btn btn-primary wide" @click="showQr = false">知道了</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.accept-btn {
  flex: none;
  height: 30px;
  padding: 0 14px;
  border-radius: 999px;
  background: linear-gradient(135deg, var(--c-primary), var(--c-accent-2));
  color: #fff;
  font-size: 11.5px;
  font-weight: 700;
}

.friends {
  min-height: 100%;
  padding: 0 16px 20px;
  background: var(--c-bg);
}

.nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 2px 10px;
}

.nav strong {
  font-size: 16px;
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

.add-btn {
  height: 32px;
  padding: 0 14px;
  border-radius: 999px;
  background: linear-gradient(135deg, var(--c-primary), var(--c-accent-2));
  color: #fff;
  font-size: 12px;
  font-weight: 700;
}

.my-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 16px;
  border-radius: 20px;
  background: linear-gradient(135deg, var(--c-primary-deep), var(--c-accent-2));
  color: #eafaf7;
  margin-bottom: 14px;
}

.my-card .label {
  font-size: 10px;
  letter-spacing: 0.16em;
  opacity: 0.7;
}

.my-card strong {
  display: block;
  font-size: 22px;
  letter-spacing: 0.06em;
  margin: 4px 0;
}

.my-card .hint {
  font-size: 10px;
  opacity: 0.7;
}

.qr-btn {
  flex: none;
  height: 36px;
  padding: 0 12px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.18);
  color: #fff;
  font-size: 11px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.qr-btn svg {
  width: 15px;
  height: 15px;
  fill: none;
  stroke: #fff;
  stroke-width: 1.8;
}

.search-box {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}

.search-box input {
  flex: 1;
  height: 44px;
  padding: 0 14px;
  border-radius: 12px;
  border: 1px solid var(--c-line);
  background: var(--c-surface);
  outline: none;
  font-size: 13px;
}

.search-box button {
  flex: none;
  padding: 0 16px;
  border-radius: 12px;
  background: var(--c-primary);
  color: #fff;
  font-size: 12px;
  font-weight: 700;
}

.result-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 14px;
}

.result-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 11px 12px;
  border-radius: 14px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
}

.r-main {
  flex: 1;
  min-width: 0;
}

.r-main strong {
  font-size: 13px;
}

.r-main p {
  font-size: 10.5px;
  color: var(--c-ink-3);
  margin-top: 2px;
}

.r-add {
  flex: none;
  height: 28px;
  padding: 0 12px;
  border-radius: 8px;
  background: var(--c-primary-soft);
  color: var(--c-primary-deep);
  font-size: 11px;
  font-weight: 700;
}

.r-add:disabled {
  background: var(--c-surface-2);
  color: var(--c-ink-3);
}

.list-title {
  font-size: 12px;
  font-weight: 700;
  color: var(--c-ink-2);
  padding: 2px 2px 8px;
}

.friend-list {
  display: flex;
  flex-direction: column;
}

.empty {
  padding: 34px 0;
  text-align: center;
  font-size: 12px;
  line-height: 1.8;
  color: var(--c-ink-3);
}

.friend-item {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 12px;
  border-radius: 15px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  margin-bottom: 8px;
  text-align: left;
}

.f-main {
  flex: 1;
  min-width: 0;
}

.f-top {
  display: flex;
  justify-content: space-between;
  gap: 8px;
}

.f-top strong {
  font-size: 13.5px;
}

.f-top span {
  font-size: 9.5px;
  color: var(--c-ink-3);
}

.f-main p {
  font-size: 11.5px;
  color: var(--c-ink-3);
  margin-top: 3px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.friend-item em {
  flex: none;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 9px;
  background: var(--c-danger);
  color: #fff;
  font-size: 10px;
  font-style: normal;
  display: flex;
  align-items: center;
  justify-content: center;
}

.overlay {
  position: fixed;
  inset: 0;
  z-index: 50;
  background: rgba(9, 42, 40, 0.42);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
}

.qr-sheet {
  width: 100%;
  max-width: 320px;
  padding: 22px;
  border-radius: 22px;
  background: var(--c-surface);
  text-align: center;
}

.qr-sheet h3 {
  font-size: 15px;
  margin-bottom: 14px;
}

.qr-img {
  width: 200px;
  height: 200px;
  margin: 0 auto;
  border-radius: 12px;
}

.qr-uid {
  font-size: 16px;
  font-weight: 800;
  letter-spacing: 0.08em;
  margin-top: 12px;
}

.qr-tip {
  font-size: 11px;
  color: var(--c-ink-3);
  margin: 6px 0 14px;
  line-height: 1.6;
}

.wide {
  width: 100%;
}
</style>